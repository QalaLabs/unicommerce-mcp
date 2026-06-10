import { UnicommerceConfig } from "./config.js";
import { AuthManager } from "./auth.js";

export class UnicommerceClient {
  private config: UnicommerceConfig;
  private auth: AuthManager;

  constructor(config: UnicommerceConfig) {
    this.config = config;
    this.auth = new AuthManager(config);
  }

  private get baseUrl(): string {
    return `https://${this.config.tenant}.unicommerce.com`;
  }

  private async request(
    method: string,
    path: string,
    body?: unknown
  ): Promise<unknown> {
    const token = await this.auth.getAccessToken();
    const url = `${this.baseUrl}${path}`;

    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    };

    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    const res = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`API error ${res.status} on ${method} ${path}: ${text}`);
    }

    if (res.status === 204) return null;

    return res.json();
  }

  // ── Product & Category ──────────────────────────────────────────
  async getCategories(): Promise<unknown> {
    return this.request("GET", "/services/rest/v1/categories");
  }

  async getCategory(code: string): Promise<unknown> {
    return this.request("GET", `/services/rest/v1/categories/${code}`);
  }

  async searchItems(params?: Record<string, string>): Promise<unknown> {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return this.request("GET", `/services/rest/v1/items${qs}`);
  }

  async getItem(sku: string): Promise<unknown> {
    return this.request("GET", `/services/rest/v1/items/${sku}`);
  }

  async createItem(data: unknown): Promise<unknown> {
    return this.request("POST", "/services/rest/v1/items", data);
  }

  async updateItem(sku: string, data: unknown): Promise<unknown> {
    return this.request("PUT", `/services/rest/v1/items/${sku}`, data);
  }

  async getChannelItemTypes(): Promise<unknown> {
    return this.request("GET", "/services/rest/v1/channelItemTypes");
  }

  // ── Inventory ───────────────────────────────────────────────────
  async getInventorySnapshot(params?: Record<string, string>): Promise<unknown> {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return this.request("GET", `/services/rest/v1/inventories${qs}`);
  }

  async adjustInventory(data: unknown): Promise<unknown> {
    return this.request("POST", "/services/rest/v1/inventories", data);
  }

  async bulkAdjustInventory(data: unknown): Promise<unknown> {
    return this.request("POST", "/services/rest/v1/inventories/bulk", data);
  }

  async markInventoryFound(data: unknown): Promise<unknown> {
    return this.request("PUT", "/services/rest/v1/inventories/markFound", data);
  }

  async getNearbyStoreInventory(params?: Record<string, string>): Promise<unknown> {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return this.request("GET", `/services/rest/v1/inventories/nearbyStore${qs}`);
  }

  // ── Sale Order ──────────────────────────────────────────────────
  async getCustomers(params?: Record<string, string>): Promise<unknown> {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return this.request("GET", `/services/rest/v1/customers${qs}`);
  }

  async createCustomer(data: unknown): Promise<unknown> {
    return this.request("POST", "/services/rest/v1/customers", data);
  }

  async searchOrders(params?: Record<string, string>): Promise<unknown> {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return this.request("GET", `/services/rest/v1/saleOrders${qs}`);
  }

  async getOrder(code: string): Promise<unknown> {
    return this.request("GET", `/services/rest/v1/saleOrders/${code}`);
  }

  async createOrder(data: unknown): Promise<unknown> {
    return this.request("POST", "/services/rest/v1/saleOrders", data);
  }

  async holdOrder(code: string, data: unknown): Promise<unknown> {
    return this.request("PUT", `/services/rest/v1/saleOrders/${code}/hold`, data);
  }

  async unholdOrder(code: string, data: unknown): Promise<unknown> {
    return this.request("PUT", `/services/rest/v1/saleOrders/${code}/unhold`, data);
  }

  async cancelOrder(code: string, data: unknown): Promise<unknown> {
    return this.request("PUT", `/services/rest/v1/saleOrders/${code}/cancel`, data);
  }

  async verifyOrder(code: string): Promise<unknown> {
    return this.request("PUT", `/services/rest/v1/saleOrders/${code}/verify`);
  }

  // ── Fulfillment ─────────────────────────────────────────────────
  async searchShippingPackages(params?: Record<string, string>): Promise<unknown> {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return this.request("GET", `/services/rest/v1/shippingPackages${qs}`);
  }

  async getShippingPackage(code: string): Promise<unknown> {
    return this.request("GET", `/services/rest/v1/shippingPackages/${code}`);
  }

  async createShippingPackage(data: unknown): Promise<unknown> {
    return this.request("POST", "/services/rest/v1/shippingPackages", data);
  }

  async getInvoices(params?: Record<string, string>): Promise<unknown> {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return this.request("GET", `/services/rest/v1/invoices${qs}`);
  }

  async createInvoice(data: unknown): Promise<unknown> {
    return this.request("POST", "/services/rest/v1/invoices", data);
  }

  async generateLabel(packageCode: string): Promise<unknown> {
    return this.request("POST", `/services/rest/v1/shippingPackages/${packageCode}/label`);
  }

  async createManifest(data: unknown): Promise<unknown> {
    return this.request("POST", "/services/rest/v1/manifests", data);
  }

  async getTracking(params?: Record<string, string>): Promise<unknown> {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return this.request("GET", `/services/rest/v1/tracking${qs}`);
  }

  async getPicklists(params?: Record<string, string>): Promise<unknown> {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return this.request("GET", `/services/rest/v1/picklists${qs}`);
  }

  async createPicklist(data: unknown): Promise<unknown> {
    return this.request("POST", "/services/rest/v1/picklists", data);
  }

  // ── Returns ─────────────────────────────────────────────────────
  async markReturned(data: unknown): Promise<unknown> {
    return this.request("POST", "/services/rest/v1/returns/markReturned", data);
  }

  async reversePickup(data: unknown): Promise<unknown> {
    return this.request("POST", "/services/rest/v1/returns/reversePickup", data);
  }

  async getAlternateItems(params?: Record<string, string>): Promise<unknown> {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return this.request("GET", `/services/rest/v1/alternateItems${qs}`);
  }

  async setAlternateItem(data: unknown): Promise<unknown> {
    return this.request("POST", "/services/rest/v1/alternateItems", data);
  }

  // ── Inbound (Vendor, PO, GRN) ──────────────────────────────────
  async getVendors(params?: Record<string, string>): Promise<unknown> {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return this.request("GET", `/services/rest/v1/vendors${qs}`);
  }

  async createVendor(data: unknown): Promise<unknown> {
    return this.request("POST", "/services/rest/v1/vendors", data);
  }

  async searchPurchaseOrders(params?: Record<string, string>): Promise<unknown> {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return this.request("GET", `/services/rest/v1/purchaseOrders${qs}`);
  }

  async getPurchaseOrder(code: string): Promise<unknown> {
    return this.request("GET", `/services/rest/v1/purchaseOrders/${code}`);
  }

  async createPurchaseOrder(data: unknown): Promise<unknown> {
    return this.request("POST", "/services/rest/v1/purchaseOrders", data);
  }

  async getGRNs(params?: Record<string, string>): Promise<unknown> {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return this.request("GET", `/services/rest/v1/grns${qs}`);
  }

  async createGRN(data: unknown): Promise<unknown> {
    return this.request("POST", "/services/rest/v1/grns", data);
  }

  // ── Facility ────────────────────────────────────────────────────
  async searchFacilities(params?: Record<string, string>): Promise<unknown> {
    const qs = params ? "?" + new URLSearchParams(params).toString() : "";
    return this.request("GET", `/services/rest/v1/facilities${qs}`);
  }

  async getFacility(code: string): Promise<unknown> {
    return this.request("GET", `/services/rest/v1/facilities/${code}`);
  }

  // ── Export Job ──────────────────────────────────────────────────
  async createExportJob(data: unknown): Promise<unknown> {
    return this.request("POST", "/services/rest/v1/exportJobs", data);
  }

  async getExportJobStatus(jobId: string): Promise<unknown> {
    return this.request("GET", `/services/rest/v1/exportJobs/${jobId}`);
  }

  async getExportJobReport(jobId: string): Promise<unknown> {
    return this.request("GET", `/services/rest/v1/exportJobs/${jobId}/report`);
  }
}
