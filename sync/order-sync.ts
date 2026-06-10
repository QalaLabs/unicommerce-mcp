import { UnicommerceClient } from "../src/client.js";
import { OdooClient } from "./odoo-client.js";
import { SkuMapper } from "./sku-mapper.js";
import { WarehouseMapper } from "./warehouse-mapper.js";
import { SyncResult } from "./types.js";

export class OrderSync {
  private unicommerce: UnicommerceClient;
  private odoo: OdooClient;
  private skuMapper: SkuMapper;
  private warehouseMapper: WarehouseMapper;

  constructor(
    unicommerce: UnicommerceClient,
    odoo: OdooClient,
    skuMapper: SkuMapper,
    warehouseMapper: WarehouseMapper
  ) {
    this.unicommerce = unicommerce;
    this.odoo = odoo;
    this.skuMapper = skuMapper;
    this.warehouseMapper = warehouseMapper;
  }

  async pullNewOrders(fromDate: string): Promise<SyncResult> {
    const errors: string[] = [];
    try {
      const result = await this.unicommerce.searchOrders({
        fromDate,
        status: "CREATED",
      }) as { content?: Array<Record<string, unknown>> };

      const orders = result?.content || [];
      let created = 0;

      for (const order of (orders as Array<Record<string, unknown>>)) {
        try {
          const orderCode = order.code as string;
          const existing = await this.odoo.searchSaleOrders([
            ["client_order_ref", "=", orderCode],
          ]);
          if (existing.length > 0) continue;

          const orderLines: Array<Record<string, unknown>> = [];
          const items = order.orderItems as Array<Record<string, unknown>> || [];

          for (const item of items) {
            const sku = item.sku as string;
            const skuMap = this.skuMapper.getByUnicommerceSku(sku);
            if (!skuMap) {
              errors.push(`No SKU mapping for ${sku} in order ${orderCode}`);
              continue;
            }
            orderLines.push([
              0,
              0,
              {
                product_id: skuMap.odooProductId,
                product_uom_qty: item.quantity as number,
                price_unit: item.sellingPrice as number || 0,
              },
            ]);
          }

          if (orderLines.length === 0) {
            errors.push(`No mappable items in order ${orderCode}`);
            continue;
          }

          await this.odoo.createSaleOrder({
            client_order_ref: orderCode,
            partner_id: 1,
            order_line: orderLines,
            date_order: order.createdDate || new Date().toISOString(),
            origin: `Unicommerce:${orderCode}`,
          });
          created++;
        } catch (err) {
          errors.push(`Order ${order.code as string}: ${(err as Error).message}`);
        }
      }

      return {
        success: errors.length === 0,
        operation: "order_pull",
        timestamp: new Date().toISOString(),
        details: `Found ${orders.length} orders, created ${created} in Odoo`,
        recordsProcessed: created,
        errors,
      };
    } catch (err) {
      return {
        success: false,
        operation: "order_pull",
        timestamp: new Date().toISOString(),
        details: "Order pull failed",
        recordsProcessed: 0,
        errors: [(err as Error).message],
      };
    }
  }

  async pushFulfilmentStatus(fromDate: string): Promise<SyncResult> {
    const errors: string[] = [];
    try {
      const result = await this.unicommerce.searchShippingPackages({
        fromDate,
      }) as { content?: Array<Record<string, unknown>> };

      const packages = result?.content || [];
      let updated = 0;

      for (const pkg of (packages as Array<Record<string, unknown>>)) {
        try {
          const orderCode = pkg.saleOrderCode as string;
          const existing = await this.odoo.searchSaleOrders([
            ["client_order_ref", "=", orderCode],
          ]);
          if (existing.length === 0) continue;

          const order = await this.odoo.getSaleOrder(existing[0]);
          const currentState = order.state as string;

          const pkgStatus = pkg.status as string;
          if (pkgStatus === "SHIPPED" && currentState !== "done") {
            const pickingData: Record<string, unknown> = {
              origin: `Unicommerce:${orderCode}`,
              move_ids: [],
            };
            await this.odoo.createStockPicking(pickingData);
            updated++;
          }
        } catch (err) {
          errors.push(`Fulfilment ${pkg.code as string}: ${(err as Error).message}`);
        }
      }

      return {
        success: errors.length === 0,
        operation: "fulfilment_push",
        timestamp: new Date().toISOString(),
        details: `Processed ${packages.length} packages, updated ${updated} in Odoo`,
        recordsProcessed: updated,
        errors,
      };
    } catch (err) {
      return {
        success: false,
        operation: "fulfilment_push",
        timestamp: new Date().toISOString(),
        details: "Fulfilment push failed",
        recordsProcessed: 0,
        errors: [(err as Error).message],
      };
    }
  }
}
