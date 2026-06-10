import { UnicommerceClient } from "../src/client.js";
import { OdooClient } from "./odoo-client.js";
import { SkuMapper } from "./sku-mapper.js";
import { SyncResult } from "./types.js";

export class ReturnsSync {
  private unicommerce: UnicommerceClient;
  private odoo: OdooClient;
  private skuMapper: SkuMapper;

  constructor(
    unicommerce: UnicommerceClient,
    odoo: OdooClient,
    skuMapper: SkuMapper
  ) {
    this.unicommerce = unicommerce;
    this.odoo = odoo;
    this.skuMapper = skuMapper;
  }

  async syncReturnOrders(fromDate: string): Promise<SyncResult> {
    const errors: string[] = [];
    let processed = 0;

    try {
      const orders = await this.unicommerce.searchOrders({
        fromDate,
        status: "RETURNED",
      }) as { content?: Array<Record<string, unknown>> };

      const returnOrders = orders?.content || [];

      for (const order of (returnOrders as Array<Record<string, unknown>>)) {
        try {
          const orderCode = order.code as string;
          const existing = await this.odoo.searchSaleOrders([
            ["client_order_ref", "=", orderCode],
          ]);
          if (existing.length === 0) continue;

          const odooOrder = await this.odoo.getSaleOrder(existing[0]);
          const items = order.orderItems as Array<Record<string, unknown>> || [];
          let returnCreated = false;

          for (const item of items) {
            const sku = item.sku as string;
            const returnedQty = item.returnedQuantity as number || 0;
            if (returnedQty <= 0) continue;

            const skuMap = this.skuMapper.getByUnicommerceSku(sku);
            if (!skuMap) {
              errors.push(`No SKU mapping for returned ${sku}`);
              continue;
            }

            await this.odoo.createReturnOrder({
              picking_id: existing[0],
              product_id: skuMap.odooProductId,
              quantity: returnedQty,
            });
            returnCreated = true;
          }

          if (returnCreated) processed++;
        } catch (err) {
          errors.push(`Return ${order.code as string}: ${(err as Error).message}`);
        }
      }

      return {
        success: errors.length === 0,
        operation: "returns_sync",
        timestamp: new Date().toISOString(),
        details: `Processed ${returnOrders.length} return orders`,
        recordsProcessed: processed,
        errors,
      };
    } catch (err) {
      return {
        success: false,
        operation: "returns_sync",
        timestamp: new Date().toISOString(),
        details: "Returns sync failed",
        recordsProcessed: 0,
        errors: [(err as Error).message],
      };
    }
  }
}
