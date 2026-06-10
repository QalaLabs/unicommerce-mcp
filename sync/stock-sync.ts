import { UnicommerceClient } from "../src/client.js";
import { OdooClient } from "./odoo-client.js";
import { WarehouseMapper } from "./warehouse-mapper.js";
import { SkuMapper } from "./sku-mapper.js";
import { SyncConfig, StockRecord, SyncResult } from "./types.js";

export class StockSync {
  private unicommerce: UnicommerceClient;
  private odoo: OdooClient;
  private warehouseMapper: WarehouseMapper;
  private skuMapper: SkuMapper;
  private config: SyncConfig;

  constructor(
    unicommerce: UnicommerceClient,
    odoo: OdooClient,
    warehouseMapper: WarehouseMapper,
    skuMapper: SkuMapper,
    config: SyncConfig
  ) {
    this.unicommerce = unicommerce;
    this.odoo = odoo;
    this.warehouseMapper = warehouseMapper;
    this.skuMapper = skuMapper;
    this.config = config;
  }

  async syncAllWarehouses(): Promise<SyncResult> {
    const errors: string[] = [];
    let processed = 0;

    try {
      const warehouses = this.warehouseMapper.getAll();
      if (warehouses.length === 0) {
        return {
          success: false,
          operation: "stock_sync_all",
          timestamp: new Date().toISOString(),
          details: "No warehouse mappings configured",
          recordsProcessed: 0,
          errors: ["Run warehouse discovery first"],
        };
      }

      for (const wh of warehouses) {
        const result = await this.syncWarehouse(wh.unicommerceFacility);
        processed += result.recordsProcessed;
        if (!result.success) errors.push(...result.errors);
      }

      return {
        success: errors.length === 0,
        operation: "stock_sync_all",
        timestamp: new Date().toISOString(),
        details: `Synced ${warehouses.length} warehouses`,
        recordsProcessed: processed,
        errors,
      };
    } catch (err) {
      return {
        success: false,
        operation: "stock_sync_all",
        timestamp: new Date().toISOString(),
        details: "Fatal error",
        recordsProcessed: processed,
        errors: [(err as Error).message],
      };
    }
  }

  async syncWarehouse(facilityCode: string): Promise<SyncResult> {
    const errors: string[] = [];
    const mapping = this.warehouseMapper.getByFacility(facilityCode);
    if (!mapping) {
      return {
        success: false,
        operation: `stock_sync_${facilityCode}`,
        timestamp: new Date().toISOString(),
        details: `No warehouse mapping for facility ${facilityCode}`,
        recordsProcessed: 0,
        errors: [],
      };
    }

    try {
      const [ucStock, odooStock] = await Promise.all([
        this.getUnicommerceStock(facilityCode),
        this.getOdooStock(mapping.odooStockLocationId),
      ]);

      const odooBySku = new Map(
        odooStock.map((s) => [s.sku, s.quantity])
      );
      const ucBySku = new Map(
        ucStock.map((s) => [s.sku, s.quantity])
      );

      const allSkus = new Set([...ucBySku.keys(), ...odooBySku.keys()]);
      let updated = 0;

      for (const sku of allSkus) {
        const ucQty = ucBySku.get(sku) || 0;
        const odooQty = odooBySku.get(sku) || 0;
        const diff = ucQty - odooQty;

        if (Math.abs(diff) < 1) continue;

        const skuMap = this.skuMapper.getByUnicommerceSku(sku);
        if (!skuMap) {
          errors.push(`No SKU mapping for ${sku}`);
          continue;
        }

        try {
          // Bidirectional sync: use Unicommerce as source of truth → update Odoo
          await this.odoo.updateProductQuantity(
            skuMap.odooProductId,
            ucQty,
            mapping.odooStockLocationId
          );
          updated++;
        } catch (err) {
          errors.push(`Failed to update Odoo for ${sku}: ${(err as Error).message}`);
        }
      }

      return {
        success: errors.length === 0,
        operation: `stock_sync_${facilityCode}`,
        timestamp: new Date().toISOString(),
        details: `Checked ${allSkus.size} SKUs, updated ${updated} in Odoo`,
        recordsProcessed: updated,
        errors,
      };
    } catch (err) {
      return {
        success: false,
        operation: `stock_sync_${facilityCode}`,
        timestamp: new Date().toISOString(),
        details: `Warehouse sync failed for ${facilityCode}`,
        recordsProcessed: 0,
        errors: [(err as Error).message],
      };
    }
  }

  async pushStockToUnicommerce(facilityCode: string): Promise<SyncResult> {
    const mapping = this.warehouseMapper.getByFacility(facilityCode);
    if (!mapping) {
      return {
        success: false,
        operation: `stock_push_${facilityCode}`,
        timestamp: new Date().toISOString(),
        details: `No mapping for ${facilityCode}`,
        recordsProcessed: 0,
        errors: [],
      };
    }

    try {
      const odooStock = await this.getOdooStock(mapping.odooStockLocationId);
      let updated = 0;

      for (const record of odooStock) {
        const skuMap = this.skuMapper.getByOdooProductId(
          parseInt(record.sku, 10) || 0
        );
        if (!skuMap) continue;

        await this.unicommerce.adjustInventory({
          sku: skuMap.unicommerceSku,
          facilityCode,
          quantity: record.quantity,
        });
        updated++;
      }

      return {
        success: true,
        operation: `stock_push_${facilityCode}`,
        timestamp: new Date().toISOString(),
        details: `Pushed ${updated} SKUs to Unicommerce`,
        recordsProcessed: updated,
        errors: [],
      };
    } catch (err) {
      return {
        success: false,
        operation: `stock_push_${facilityCode}`,
        timestamp: new Date().toISOString(),
        details: "Push to Unicommerce failed",
        recordsProcessed: 0,
        errors: [(err as Error).message],
      };
    }
  }

  private async getUnicommerceStock(facilityCode: string): Promise<StockRecord[]> {
    const result = await this.unicommerce.getInventorySnapshot({ facilityCode }) as {
      content?: Array<Record<string, unknown>>;
    };
    const items = result?.content || result || [];
    return (items as Array<Record<string, unknown>>).map((item: Record<string, unknown>) => ({
      sku: item.sku as string,
      warehouseCode: facilityCode,
      warehouseName: "",
      quantity: parseInt(String(item.availableQuantity ?? item.quantity ?? 0), 10),
      lastUpdated: new Date().toISOString(),
    }));
  }

  private async getOdooStock(locationId: number): Promise<StockRecord[]> {
    const quants = await this.odoo.getStockByLocation(locationId);
    const products = await this.odoo.getProducts(["id", "default_code", "name"]);
    const productMap = new Map(
      (products as Array<Record<string, unknown>>).map((p) => [p.id as number, p])
    );

    return quants.map((q) => {
      const product = productMap.get(q.productId);
      return {
        sku: (product?.default_code as string) || String(q.productId),
        warehouseCode: String(locationId),
        warehouseName: "",
        quantity: q.quantity,
        lastUpdated: new Date().toISOString(),
      };
    });
  }
}
