import { UnicommerceClient } from "../src/client.js";
import { OdooClient } from "./odoo-client.js";
import { WarehouseMapper } from "./warehouse-mapper.js";
import { SkuMapper } from "./sku-mapper.js";
import { StockSync } from "./stock-sync.js";
import { OrderSync } from "./order-sync.js";
import { ReturnsSync } from "./returns-sync.js";
import { DiscrepancyDetector } from "./discrepancy.js";
import { Alerter } from "./alerts.js";
import { FileFallback } from "./fallback.js";
import { DashboardWriter } from "./dashboard.js";
import { SyncConfig, SyncResult } from "./types.js";
import fs from "fs";
import path from "path";

export class SyncOrchestrator {
  private unicommerce: UnicommerceClient;
  private odoo: OdooClient;
  private warehouseMapper: WarehouseMapper;
  private skuMapper: SkuMapper;
  private stockSync: StockSync;
  private orderSync: OrderSync;
  private returnsSync: ReturnsSync;
  private discrepancyDetector: DiscrepancyDetector;
  private alerter: Alerter;
  private fallback: FileFallback;
  private dashboard: DashboardWriter;
  private config: SyncConfig;

  constructor(config: SyncConfig) {
    this.config = config;
    this.unicommerce = new UnicommerceClient(config.unicommerce);
    this.odoo = new OdooClient(config.odoo);
    this.warehouseMapper = new WarehouseMapper(this.odoo, this.unicommerce);
    this.skuMapper = new SkuMapper();
    this.alerter = new Alerter(config);
    this.stockSync = new StockSync(
      this.unicommerce, this.odoo,
      this.warehouseMapper, this.skuMapper, config
    );
    this.orderSync = new OrderSync(
      this.unicommerce, this.odoo,
      this.skuMapper, this.warehouseMapper
    );
    this.returnsSync = new ReturnsSync(
      this.unicommerce, this.odoo, this.skuMapper
    );
    this.discrepancyDetector = new DiscrepancyDetector(
      this.unicommerce, this.odoo,
      this.warehouseMapper, this.skuMapper,
      this.alerter, config
    );
    this.fallback = new FileFallback(config);
    this.dashboard = new DashboardWriter(config, this.warehouseMapper);
  }

  async runFullSync(): Promise<{
    stock: SyncResult;
    orders: SyncResult;
    returns: SyncResult;
    discrepancies: number;
  }> {
    console.log("=== Starting Full Sync ===");

    // Health check both systems
    const [ucOk, odooOk] = await Promise.all([
      this.healthCheckUnicommerce(),
      this.healthCheckOdoo(),
    ]);

    if (!ucOk) {
      console.error("Unicommerce unreachable, switching to file fallback");
      await this.alerter.sendRaw("Unicommerce API unreachable — sync paused, using file fallback");
      return { stock: { success: false, operation: "full_sync", timestamp: new Date().toISOString(), details: "Unicommerce API unavailable", recordsProcessed: 0, errors: ["API unreachable"] }, orders: { success: false, operation: "full_sync", timestamp: new Date().toISOString(), details: "Skipped", recordsProcessed: 0, errors: [] }, returns: { success: false, operation: "full_sync", timestamp: new Date().toISOString(), details: "Skipped", recordsProcessed: 0, errors: [] }, discrepancies: 0 };
    }

    if (!odooOk) {
      console.error("Odoo unreachable");
      await this.alerter.sendRaw("Odoo ERP unreachable — sync failed");
      return { stock: { success: false, operation: "full_sync", timestamp: new Date().toISOString(), details: "Odoo API unavailable", recordsProcessed: 0, errors: ["Odoo unreachable"] }, orders: { success: false, operation: "full_sync", timestamp: new Date().toISOString(), details: "Skipped", recordsProcessed: 0, errors: [] }, returns: { success: false, operation: "full_sync", timestamp: new Date().toISOString(), details: "Skipped", recordsProcessed: 0, errors: [] }, discrepancies: 0 };
    }

    // Run sync operations in parallel
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

    const [stockResult, orderResult, returnsResult] = await Promise.all([
      this.stockSync.syncAllWarehouses(),
      this.orderSync.pullNewOrders(yesterday),
      this.returnsSync.syncReturnOrders(yesterday),
    ]);

    // Check discrepancies
    const discrepancies = await this.discrepancyDetector.checkAll();

    // Update dashboard
    await this.updateDashboard();

    // Process any fallback files
    await this.processFallbackFiles();

    // Send summary alert
    const summary: SyncResult = {
      success: stockResult.success && orderResult.success && returnsResult.success,
      operation: "full_sync",
      timestamp: new Date().toISOString(),
      details: `Stock: ${stockResult.recordsProcessed}, Orders: ${orderResult.recordsProcessed}, Returns: ${returnsResult.recordsProcessed}, Discrepancies: ${discrepancies.length}`,
      recordsProcessed: stockResult.recordsProcessed + orderResult.recordsProcessed + returnsResult.recordsProcessed,
      errors: [
        ...stockResult.errors,
        ...orderResult.errors,
        ...returnsResult.errors,
      ],
    };

    await this.alerter.sendSyncSuccessAlert(summary);

    console.log("=== Full Sync Complete ===");
    return { stock: stockResult, orders: orderResult, returns: returnsResult, discrepancies: discrepancies.length };
  }

  async runStockSync(facilityCode?: string): Promise<SyncResult> {
    if (facilityCode) {
      return await this.stockSync.syncWarehouse(facilityCode);
    }
    return await this.stockSync.syncAllWarehouses();
  }

  async runOrderSync(daysBack = 1): Promise<SyncResult> {
    const fromDate = new Date(Date.now() - daysBack * 86400000).toISOString().slice(0, 10);
    return await this.orderSync.pullNewOrders(fromDate);
  }

  async runFulfilmentSync(daysBack = 1): Promise<SyncResult> {
    const fromDate = new Date(Date.now() - daysBack * 86400000).toISOString().slice(0, 10);
    return await this.orderSync.pushFulfilmentStatus(fromDate);
  }

  async runReturnsSync(daysBack = 7): Promise<SyncResult> {
    const fromDate = new Date(Date.now() - daysBack * 86400000).toISOString().slice(0, 10);
    return await this.returnsSync.syncReturnOrders(fromDate);
  }

  async runDiscrepancyCheck(): Promise<number> {
    const discrepancies = await this.discrepancyDetector.checkAll();
    return discrepancies.length;
  }

  async generateWeeklyReport(): Promise<string> {
    return await this.discrepancyDetector.generateWeeklyReport();
  }

  async discoverMappings(): Promise<void> {
    console.log("Auto-discovering warehouse mappings...");
    const warehouses = await this.warehouseMapper.discoverAndMap();
    console.log(`Found ${warehouses.length} warehouse mappings`);

    console.log("Auto-mapping SKUs...");
    const [itemsResult, products] = await Promise.all([
      this.unicommerce.searchItems({ size: "1000" }) as Promise<{ content?: Array<{ sku: string; name?: string }> }>,
      this.odoo.getProducts(["id", "default_code", "name"]),
    ]);
    const items = itemsResult?.content || [];
    const mappings = await this.skuMapper.autoMapFromSystems(
      items as Array<{ sku: string; name?: string }>,
      products as Array<{ id: number; default_code: string; name: string }>
    );
    console.log(`Mapped ${mappings.length} SKUs`);
  }

  private async healthCheckUnicommerce(): Promise<boolean> {
    try {
      await this.unicommerce.searchFacilities({ size: "1" });
      return true;
    } catch {
      return false;
    }
  }

  private async healthCheckOdoo(): Promise<boolean> {
    return await this.odoo.healthCheck();
  }

  private async updateDashboard(): Promise<void> {
    try {
      const warehouseStock = [];
      for (const wh of this.warehouseMapper.getAll()) {
        const snapshot = await this.unicommerce.getInventorySnapshot({
          facilityCode: wh.unicommerceFacility,
        }) as { content?: Array<Record<string, unknown>> };
        const items = (snapshot?.content || []) as Array<Record<string, unknown>>;
        warehouseStock.push({
          facility: wh.unicommerceFacility,
          stock: items.map((i) => ({
            sku: i.sku as string,
            quantity: parseInt(String(i.availableQuantity ?? i.quantity ?? 0), 10),
          })),
        });
      }

      const html = await this.dashboard.generateHtmlReport(warehouseStock, []);
      const dashboardDir = path.resolve(process.cwd(), "data", "dashboard");
      if (!fs.existsSync(dashboardDir)) {
        fs.mkdirSync(dashboardDir, { recursive: true });
      }
      fs.writeFileSync(
        path.join(dashboardDir, "dashboard.html"),
        html,
        "utf-8"
      );

      const csv = await this.dashboard.generateCsvData(warehouseStock);
      fs.writeFileSync(
        path.join(dashboardDir, `stock-${new Date().toISOString().slice(0, 10)}.csv`),
        csv,
        "utf-8"
      );
    } catch (err) {
      console.error("Dashboard update failed:", (err as Error).message);
    }
  }

  private async processFallbackFiles(): Promise<void> {
    const files = this.fallback.getUnsyncedFiles();
    if (files.length === 0) return;

    console.log(`Processing ${files.length} unsynced fallback files`);

    for (const file of files) {
      try {
        const basename = path.basename(file);
        if (basename.startsWith("stock-snapshot-")) {
          const records = await this.fallback.readStockSnapshot(file);
          for (const record of records) {
            try {
              await this.unicommerce.adjustInventory({
                sku: record.sku,
                facilityCode: record.warehouseCode,
                quantity: record.quantity,
              });
            } catch (err) {
              console.error(`Fallback stock replay error for ${record.sku}:`, err);
            }
          }
        }
        this.fallback.markSynced(file);
      } catch (err) {
        console.error(`Fallback processing error for ${file}:`, err);
      }
    }
  }
}
