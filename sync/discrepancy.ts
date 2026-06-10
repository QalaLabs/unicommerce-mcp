import { UnicommerceClient } from "../src/client.js";
import { OdooClient } from "./odoo-client.js";
import { SkuMapper } from "./sku-mapper.js";
import { WarehouseMapper } from "./warehouse-mapper.js";
import { Alerter } from "./alerts.js";
import { SyncConfig, Discrepancy } from "./types.js";

export class DiscrepancyDetector {
  private unicommerce: UnicommerceClient;
  private odoo: OdooClient;
  private warehouseMapper: WarehouseMapper;
  private skuMapper: SkuMapper;
  private alerter: Alerter;
  private config: SyncConfig;

  constructor(
    unicommerce: UnicommerceClient,
    odoo: OdooClient,
    warehouseMapper: WarehouseMapper,
    skuMapper: SkuMapper,
    alerter: Alerter,
    config: SyncConfig
  ) {
    this.unicommerce = unicommerce;
    this.odoo = odoo;
    this.warehouseMapper = warehouseMapper;
    this.skuMapper = skuMapper;
    this.alerter = alerter;
    this.config = config;
  }

  async checkAll(): Promise<Discrepancy[]> {
    const allDiscrepancies: Discrepancy[] = [];

    for (const wh of this.warehouseMapper.getAll()) {
      const discrepancies = await this.checkWarehouse(wh.unicommerceFacility);
      allDiscrepancies.push(...discrepancies);
    }

    if (allDiscrepancies.length > 0) {
      const severe = allDiscrepancies.filter(
        (d) => Math.abs(d.difference) >= this.config.sync.discrepancyThreshold
      );
      if (severe.length > 0) {
        await this.alerter.sendDiscrepancyAlert(severe);
      }
    }

    return allDiscrepancies;
  }

  async checkWarehouse(facilityCode: string): Promise<Discrepancy[]> {
    const discrepancies: Discrepancy[] = [];
    const mapping = this.warehouseMapper.getByFacility(facilityCode);
    if (!mapping) return discrepancies;

    const [ucResult, odooQuants] = await Promise.all([
      this.unicommerce.getInventorySnapshot({ facilityCode }) as Promise<{ content?: Array<Record<string, unknown>> }>,
      this.odoo.getStockByLocation(mapping.odooStockLocationId),
    ]);

    const ucItems = ucResult?.content || [];
    const odooProducts = await this.odoo.getProducts(["id", "default_code", "name"]);
    const odooBySku = new Map(
      (odooProducts as Array<Record<string, unknown>>).map((p) => [p.default_code as string, p])
    );

    const ucBySku = new Map(
      (ucItems as Array<Record<string, unknown>>).map((i) => [i.sku as string, parseInt(String(i.availableQuantity ?? i.quantity ?? 0), 10)])
    );

    const odooBySkuQty = new Map(
      odooQuants.map((q) => {
        const p = odooProducts as Array<Record<string, unknown>>;
        const product = p.find((pp) => pp.id === q.productId);
        return [(product?.default_code as string) || String(q.productId), q.quantity];
      })
    );

    const allSkus = new Set([...ucBySku.keys(), ...odooBySkuQty.keys()]);

    for (const sku of allSkus) {
      const ucQty = ucBySku.get(sku) || 0;
      const odooQty = odooBySkuQty.get(sku) || 0;
      const diff = ucQty - odooQty;

      if (diff !== 0) {
        discrepancies.push({
          sku,
          warehouse: facilityCode,
          unicommerceQty: ucQty,
          odooQty,
          difference: diff,
          detectedAt: new Date().toISOString(),
        });
      }
    }

    return discrepancies;
  }

  async generateWeeklyReport(): Promise<string> {
    const discrepancies = await this.checkAll();
    const now = new Date();

    let report = `=== WEEKLY DATA HEALTH REPORT ===\n`;
    report += `Generated: ${now.toISOString()}\n`;
    report += `Warehouses monitored: ${this.warehouseMapper.getAll().length}\n`;
    report += `SKUs tracked: ${this.skuMapper.getAll().length}\n`;
    report += `\n`;

    const severe = discrepancies.filter(
      (d) => Math.abs(d.difference) >= this.config.sync.discrepancyThreshold
    );
    const minor = discrepancies.filter(
      (d) => Math.abs(d.difference) < this.config.sync.discrepancyThreshold
    );

    report += `Total discrepancies: ${discrepancies.length}\n`;
    report += `  Severe (>= ${this.config.sync.discrepancyThreshold} units): ${severe.length}\n`;
    report += `  Minor: ${minor.length}\n\n`;

    if (severe.length > 0) {
      report += `--- SEVERE DISCREPANCIES ---\n`;
      for (const d of severe) {
        report += `${d.sku} @ ${d.warehouse}: UC=${d.unicommerceQty} Odoo=${d.odooQty} (diff=${d.difference})\n`;
      }
      report += `\n`;
    }

    const duplicates = this.skuMapper.findDuplicateSkus();
    if (duplicates.length > 0) {
      report += `--- DUPLICATE SKU WARNINGS ---\n`;
      for (const d of duplicates) {
        report += `${d.sku} appears ${d.count} times in mapping\n`;
      }
      report += `\n`;
    }

    report += `=== END REPORT ===\n`;
    return report;
  }
}
