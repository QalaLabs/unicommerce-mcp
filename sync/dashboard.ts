import { SyncConfig, WarehouseMapping, Discrepancy } from "./types.js";
import { WarehouseMapper } from "./warehouse-mapper.js";

export class DashboardWriter {
  private config: SyncConfig;
  private warehouseMapper: WarehouseMapper;

  constructor(config: SyncConfig, warehouseMapper: WarehouseMapper) {
    this.config = config;
    this.warehouseMapper = warehouseMapper;
  }

  async generateHtmlReport(
    warehouseStock: Array<{
      facility: string;
      stock: Array<{ sku: string; quantity: number }>;
    }>,
    discrepancies: Discrepancy[]
  ): Promise<string> {
    const title = "Unicommerce ↔ Odoo Sync Dashboard";
    const now = new Date().toISOString();

    let html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>${title}</title>
<style>
body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; max-width: 1200px; margin: 0 auto; padding: 20px; background: #f5f5f5; }
h1 { color: #1a1a2e; }
.card { background: white; border-radius: 8px; padding: 20px; margin: 16px 0; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
table { width: 100%; border-collapse: collapse; }
th, td { padding: 8px 12px; text-align: left; border-bottom: 1px solid #eee; }
th { background: #1a1a2e; color: white; }
tr:hover { background: #f0f0f0; }
.badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: 600; }
.badge-ok { background: #d4edda; color: #155724; }
.badge-warn { background: #fff3cd; color: #856404; }
.badge-err { background: #f8d7da; color: #721c24; }
.discrepancy { color: #dc3545; font-weight: 600; }
.summary { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; }
.stat { text-align: center; padding: 20px; }
.stat-value { font-size: 32px; font-weight: 700; }
.stat-label { font-size: 14px; color: #666; }
</style></head>
<body>
<h1>${title}</h1>
<p>Updated: ${now}</p>
`;

    // Summary stats
    const totalWarehouses = this.warehouseMapper.getAll().length;
    const totalDiscrepancies = discrepancies.length;
    const severeDiscrepancies = discrepancies.filter(
      (d) => Math.abs(d.difference) >= this.config.sync.discrepancyThreshold
    ).length;

    html += `<div class="card summary">
<div class="stat"><div class="stat-value">${totalWarehouses}</div><div class="stat-label">Warehouses</div></div>
<div class="stat"><div class="stat-value">${totalDiscrepancies}</div><div class="stat-label">Discrepancies</div></div>
<div class="stat"><div class="stat-value ${severeDiscrepancies > 0 ? 'discrepancy' : ''}">${severeDiscrepancies}</div><div class="stat-label">Critical</div></div>
</div>`;

    // Warehouse stock tables
    for (const ws of warehouseStock) {
      html += `<div class="card"><h2>${ws.facility}</h2>`;
      if (ws.stock.length === 0) {
        html += `<p>No stock records</p>`;
      } else {
        html += `<table><thead><tr><th>SKU</th><th>Quantity</th></tr></thead><tbody>`;
        for (const s of ws.stock) {
          html += `<tr><td>${s.sku}</td><td>${s.quantity}</td></tr>`;
        }
        html += `</tbody></table>`;
      }
      html += `</div>`;
    }

    // Discrepancies table
    if (discrepancies.length > 0) {
      html += `<div class="card"><h2>Stock Discrepancies</h2>
<table><thead><tr><th>SKU</th><th>Warehouse</th><th>UC</th><th>Odoo</th><th>Diff</th></tr></thead><tbody>`;
      for (const d of discrepancies) {
        const isSevere = Math.abs(d.difference) >= this.config.sync.discrepancyThreshold;
        html += `<tr class="${isSevere ? 'discrepancy' : ''}">
<td>${d.sku}</td><td>${d.warehouse}</td>
<td>${d.unicommerceQty}</td><td>${d.odooQty}</td>
<td>${d.difference > 0 ? "+" : ""}${d.difference}</td></tr>`;
      }
      html += `</tbody></table></div>`;
    }

    html += `</body></html>`;
    return html;
  }

  async generateCsvData(
    warehouseStock: Array<{
      facility: string;
      stock: Array<{ sku: string; quantity: number }>;
    }>
  ): Promise<string> {
    const rows: string[] = ["warehouse,sku,quantity,timestamp"];
    const now = new Date().toISOString();
    for (const ws of warehouseStock) {
      for (const s of ws.stock) {
        rows.push(`${ws.facility},${s.sku},${s.quantity},${now}`);
      }
    }
    return rows.join("\n");
  }
}
