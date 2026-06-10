# Conflict Resolution Rules — Unicommerce ↔ Odoo Sync

## Source of Truth Hierarchy

When inventory quantities differ between Unicommerce and Odoo, the following rules determine which system's value is authoritative:

### 1. Unicommerce is Source of Truth for Live Stock
- **Rule**: Unicommerce OMS reflects real-time warehouse stock (inward/outward transactions processed through WMS).
- **Direction**: Unicommerce → Odoo (overwrite)
- **When**: During daily scheduled sync (7 AM) and on order/fulfilment events
- **Exception**: If Unicommerce API is unreachable for > 2 consecutive sync cycles, Odoo becomes temporary source of truth

### 2. Odoo is Source of Truth for:
- **Rule**: Odoo master data is authoritative for:
  - Product master (SKU, name, HSN, tax rates)
  - Customer master
  - Pricing rules
- **Direction**: Odoo → Unicommerce (create/update)
- **When**: During initial setup and weekly master data sync

### 3. Threshold-Based Alerts

| Difference | Action |
|-----------|--------|
| 0 units | No action (in sync) |
| 1–9 units | Log discrepancy; no alert; auto-correct on next sync |
| 10+ units | Alert ops team via WhatsApp; log to discrepancy report; auto-correct with audit trail |
| 50+ units | Critical alert; pause auto-sync for that SKU; require manual reconciliation |

### 4. Conflict Resolution by Scenario

#### Scenario A: Unicommerce has higher stock than Odoo
- **Likely cause**: Recent inward/GRN processed in Unicommerce but not yet reflected in Odoo
- **Resolution**: Update Odoo stock to match Unicommerce
- **Audit**: Log `[AUTO] UC>ODOO: {sku} UC={qty} ODOO={qty}`

#### Scenario B: Odoo has higher stock than Unicommerce
- **Likely cause**::
  - Goods issued from warehouse recorded in Odoo but not yet dispatched in Unicommerce
  - Manual stock adjustment in Odoo
- **Resolution**::
  - If discrepancy < threshold: overwrite Odoo with Unicommerce value
  - If discrepancy >= threshold: flag for manual review, send alert

#### Scenario C: SKU exists in one system but not the other
- **Likely cause**::
  - New product created in Odoo but not pushed to Unicommerce
  - SKU created directly in Unicommerce channel integration
- **Resolution**::
  - Check SKU mapping file
  - If unmapped, add entry and push product data to missing system
  - Alert: `[SKU_MISMATCH] {sku} missing in {system}`

### 5. Duplicate SKU Handling

SKU mapping file (`data/sku-mapping.csv`) must have unique `unicommerce_sku` entries.
- If duplicate found: log warning, use first occurrence, flag for manual cleanup
- Weekly health report lists all duplicates
- Sync engine skips duplicate-mapped SKUs (requires manual resolution)

### 6. Sync Failure Recovery

#### API Unavailable
1. Sync engine switches to file fallback (CSV in `data/fallback/`)
2. Fallback files are replayed when API recovers
3. Missed syncs are logged with timestamps

#### Partial Failure (one SKU fails)
1. Log the error with SKU + reason
2. Continue processing remaining SKUs
3. Failed SKU is retried on next sync cycle (up to 3 attempts)
4. After 3 failures, SKU is blacklisted until manual review

### 7. Manual Override

Any SKU can be temporarily excluded from auto-sync:
- Add to `data/sync-exclusions.json`: `{ "sku": "SKU001", "reason": "Manual count in progress", "until": "2026-06-15" }`
- Excluded SKUs are logged but not modified
- Exclusion expires automatically on the `until` date

### 8. Audit Trail

All sync operations log to `data/audit/`:
- `sync-{YYYY-MM-DD}.log` — All operations and results
- `discrepancy-{YYYY-MM-DD}.csv` — Stock differences detected
- `errors-{YYYY-MM-DD}.csv` — Failed operations with context
