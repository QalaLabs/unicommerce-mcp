---
type: project
title: "Unicommerce MCP"
status: active
tags:
  - project
  - unicommerce
  - uniware
  - mcp
  - typescript
  - odoo
  - sync
related:
  - "[[Odoo MCP Connector]]"
  - "[[Shiprocket MCP Server]]"
  - "[[Odoo-Tally Integration]]"
---

# Unicommerce MCP

**Repo:** `https://github.com/QalaLabs/unicommerce-mcp`

MCP server for Unicommerce (Uniware) OMS/WMS + bi-directional inventory sync engine with Odoo ERP.

## Stack

- **Runtime:** Node.js 22, TypeScript (ES2022, NodeNext)
- **Framework:** `@modelcontextprotocol/sdk` v1.29, `zod` v4
- **Transport:** STDIO
- **Auth:** OAuth 2.0 password grant (Unicommerce), XML-RPC (Odoo)

## MCP Server — 48 Tools

### Product (7)
`product_get_categories`, `product_get_category`, `product_search_items`, `product_get_item`, `product_create_item`, `product_update_item`, `product_get_channel_item_types`

### Inventory (5)
`inventory_get_snapshot`, `inventory_adjust`, `inventory_bulk_adjust`, `inventory_mark_found`, `inventory_get_nearby_store`

### Sale Order (10)
`order_search`, `order_get`, `order_create`, `order_hold`, `order_unhold`, `order_cancel`, `order_verify`, `customer_search`, `customer_create`

### Fulfillment (10)
`fulfillment_search_packages`, `fulfillment_get_package`, `fulfillment_create_package`, `fulfillment_generate_label`, `fulfillment_create_manifest`, `fulfillment_get_tracking`, `fulfillment_get_picklists`, `fulfillment_create_picklist`, `fulfillment_get_invoices`, `fulfillment_create_invoice`

### Returns (4)
`returns_mark_returned`, `returns_reverse_pickup`, `returns_get_alternate_items`, `returns_set_alternate_item`

### Inbound (7)
`inbound_get_vendors`, `inbound_create_vendor`, `inbound_search_purchase_orders`, `inbound_get_purchase_order`, `inbound_create_purchase_order`, `inbound_get_grns`, `inbound_create_grn`

### Facility (2)
`facility_search`, `facility_get`

### Export (3)
`export_create_job`, `export_get_job_status`, `export_get_job_report`

## Sync Engine — Bi-directional Odoo Sync

### Modules

| Module | Purpose |
|--------|---------|
| `odoo-client.ts` | Odoo XML-RPC wrapper (auth, stock.quant, sale.order, stock.picking, stock.return.picking) |
| `sku-mapper.ts` | CSV-backed SKU mapping (unicommerce_sku ↔ odoo_product_id), auto-discovery, duplicate detection |
| `warehouse-mapper.ts` | JSON-backed facility ↔ warehouse mapping, auto-discovery from both systems |
| `stock-sync.ts` | Bi-directional stock sync (UC primary → Odoo, with optional Odoo → UC push) |
| `order-sync.ts` | Pull new orders from Unicommerce → Odoo, push fulfilment status back |
| `returns-sync.ts` | Sync return orders into Odoo |
| `discrepancy.ts` | Detects stock differences > 10 units, flags duplicate SKUs, generates weekly health report |
| `alerts.ts` | Multi-channel alerts: WhatsApp Business API + webhooks |
| `fallback.ts` | CSV file fallback when API is down, auto-replays unsynced files on recovery |
| `scheduler.ts` | `node-cron` daemon (default: `0 7 * * *`) |
| `dashboard.ts` | HTML dashboard + CSV data export for warehouse-level view |
| `orchestrator.ts` | Coordinates full sync: health check → stock → orders → returns → discrepancies → dashboard → fallback replay → alert |
| `cli.ts` | CLI entry (11 commands: sync, sync-stock, sync-orders, sync-fulfilments, sync-returns, discover, check, report, schedule, health) |

### Key Design Decisions

- **Source of truth**: Unicommerce for live stock, Odoo for master data (SKU, customer, pricing)
- **Discrepancy threshold**: Configurable (default 10 units); triggers WhatsApp alert + auto-correction with audit trail
- **Fallback**: CSV snapshots written when API unavailable; replay on recovery
- **Conflict resolution**: 8-scenario rules doc at `docs/conflict-resolution.md`

## Env Vars

`UNICOMMERCE_TENANT`, `UNICOMMERCE_CLIENT_ID`, `UNICOMMERCE_CLIENT_SECRET`, `UNICOMMERCE_USERNAME`, `UNICOMMERCE_PASSWORD`, `UNICOMMERCE_FACILITY_CODE`, `ODOO_URL`, `ODOO_DATABASE`, `ODOO_USERNAME`, `ODOO_PASSWORD`, `WHATSAPP_API_URL`, `WHATSAPP_API_TOKEN`, `WHATSAPP_TO_PHONE`, `SYNC_SCHEDULE`, `DISCREPANCY_THRESHOLD`
