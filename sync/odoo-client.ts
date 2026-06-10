import xmlrpc from "xmlrpc";
import { SyncConfig, StockRecord } from "./types.js";

export class OdooClient {
  private common: xmlrpc.Client;
  private models: xmlrpc.Client;
  private uid: number | null = null;
  private config: SyncConfig["odoo"];

  constructor(config: SyncConfig["odoo"]) {
    this.config = config;
    const url = new URL(config.url);
    const isSecure = url.protocol === "https:";

    this.common = isSecure
      ? xmlrpc.createSecureClient({ host: url.hostname, port: parseInt(url.port || "443"), path: "/xmlrpc/2/common" })
      : xmlrpc.createClient({ host: url.hostname, port: parseInt(url.port || "80"), path: "/xmlrpc/2/common" });

    this.models = isSecure
      ? xmlrpc.createSecureClient({ host: url.hostname, port: parseInt(url.port || "443"), path: "/xmlrpc/2/object" })
      : xmlrpc.createClient({ host: url.hostname, port: parseInt(url.port || "80"), path: "/xmlrpc/2/object" });
  }

  async authenticate(): Promise<number> {
    return new Promise((resolve, reject) => {
      this.common.methodCall(
        "authenticate",
        [this.config.database, this.config.username, this.config.password, {}],
        (err: Error | null, uid: number) => {
          if (err) return reject(new Error(`Odoo auth failed: ${err.message}`));
          if (!uid) return reject(new Error("Odoo auth returned false - invalid credentials"));
          this.uid = uid;
          resolve(uid);
        }
      );
    });
  }

  private async execute(
    model: string,
    method: string,
    ...args: unknown[]
  ): Promise<unknown> {
    if (!this.uid) await this.authenticate();
    return new Promise((resolve, reject) => {
      this.models.methodCall(
        "execute_kw",
        [this.config.database, this.uid, this.config.password, model, method, ...args],
        (err: Error | null, result: unknown) => {
          if (err) return reject(new Error(`Odoo ${model}.${method}: ${err.message}`));
          resolve(result);
        }
      );
    });
  }

  async getProducts(fields?: string[]): Promise<Array<Record<string, unknown>>> {
    const ids = await this.execute("product.product", "search", [[]]) as number[];
    if (!ids || ids.length === 0) return [];
    const result = await this.execute(
      "product.product",
      "read",
      [ids, fields || ["id", "default_code", "name", "qty_available"]]
    ) as Array<Record<string, unknown>>;
    return result;
  }

  async getStockByLocation(
    locationId: number,
    productIds?: number[]
  ): Promise<Array<{ productId: number; quantity: number; productName?: string }>> {
    const domain: unknown[] = [["location_id", "=", locationId]];
    if (productIds?.length) domain.push(["product_id", "in", productIds]);

    const quants = await this.execute(
      "stock.quant",
      "search_read",
      [domain, ["product_id", "quantity", "location_id"]]
    ) as Array<Record<string, unknown>>;

    return (quants || []).map((q) => ({
      productId: (q.product_id as number[])[0],
      quantity: q.quantity as number,
    }));
  }

  async getWarehouses(): Promise<Array<Record<string, unknown>>> {
    const ids = await this.execute("stock.warehouse", "search", [[]]) as number[];
    if (!ids?.length) return [];
    return await this.execute(
      "stock.warehouse",
      "read",
      [ids, ["id", "name", "code", "lot_stock_id"]]
    ) as Array<Record<string, unknown>>;
  }

  async getStockLocationId(warehouseId: number): Promise<number> {
    const wh = await this.execute(
      "stock.warehouse",
      "read",
      [[warehouseId], ["lot_stock_id"]]
    ) as { lot_stock_id: number[] };
    return wh.lot_stock_id[0];
  }

  async updateProductQuantity(
    productId: number,
    newQuantity: number,
    locationId: number
  ): Promise<void> {
    await this.execute(
      "stock.quant",
      "update_or_create",
      [{ product_id: productId, location_id: locationId }],
      { inventory_quantity: newQuantity }
    );
  }

  async createSaleOrder(data: Record<string, unknown>): Promise<number> {
    return await this.execute("sale.order", "create", [data]) as number;
  }

  async searchSaleOrders(domain: unknown[]): Promise<number[]> {
    return await this.execute("sale.order", "search", [domain]) as number[];
  }

  async getSaleOrder(orderId: number): Promise<Record<string, unknown>> {
    return await this.execute(
      "sale.order",
      "read",
      [[orderId], ["name", "state", "partner_id", "order_line", "date_order"]]
    ) as Record<string, unknown>;
  }

  async createStockPicking(data: Record<string, unknown>): Promise<number> {
    return await this.execute("stock.picking", "create", [data]) as number;
  }

  async updateStockPicking(pickingId: number, data: Record<string, unknown>): Promise<void> {
    await this.execute("stock.picking", "write", [[pickingId], data]);
  }

  async createReturnOrder(data: Record<string, unknown>): Promise<number> {
    return await this.execute("stock.return.picking", "create", [data]) as number;
  }

  async getProductsBySku(skus: string[]): Promise<Array<Record<string, unknown>>> {
    const domain = [["default_code", "in", skus]];
    const ids = await this.execute("product.product", "search", [domain]) as number[];
    if (!ids?.length) return [];
    return await this.execute(
      "product.product",
      "read",
      [ids, ["id", "default_code", "name", "qty_available", "type"]]
    ) as Array<Record<string, unknown>>;
  }

  async healthCheck(): Promise<boolean> {
    try {
      await this.authenticate();
      return true;
    } catch {
      return false;
    }
  }
}
