export interface SyncConfig {
  unicommerce: {
    tenant: string;
    clientId: string;
    clientSecret: string;
    username: string;
    password: string;
    facilityCode?: string;
  };
  odoo: {
    url: string;
    database: string;
    username: string;
    password: string;
  };
  sync: {
    schedule: string;
    discrepancyThreshold: number;
    defaultUnicommerceFacility: string;
    defaultOdooWarehouse: string;
    odooStockLocationId?: number;
    retryAttempts: number;
    retryDelayMs: number;
  };
  alerts: {
    whatsapp: {
      enabled: boolean;
      apiUrl?: string;
      apiToken?: string;
      toPhone?: string;
    };
    webhook?: {
      url: string;
    };
  };
  fallback: {
    dir: string;
    enabled: boolean;
  };
  dashboard: {
    googleSheets: {
      enabled: boolean;
      sheetId?: string;
      credentials?: string;
    };
  };
}

export interface StockRecord {
  sku: string;
  warehouseCode: string;
  warehouseName: string;
  quantity: number;
  lastUpdated: string;
}

export interface OrderRecord {
  code: string;
  channel: string;
  channelOrderCode: string;
  customer: { name: string; email?: string; phone?: string };
  items: Array<{ sku: string; quantity: number; sellingPrice?: number }>;
  status: string;
  createdDate: string;
  facilityCode?: string;
}

export interface FulfilmentRecord {
  packageCode: string;
  orderCode: string;
  status: string;
  trackingNumber?: string;
  shippingProvider?: string;
  items: Array<{ sku: string; quantity: number }>;
  createdDate: string;
}

export interface ReturnRecord {
  returnCode: string;
  orderCode: string;
  sku: string;
  quantity: number;
  reason?: string;
  status: string;
  returnDate: string;
}

export interface SkuMapping {
  unicommerceSku: string;
  odooProductId: number;
  odooProductName: string;
  warehouseMapping: Record<string, string>;
}

export interface WarehouseMapping {
  unicommerceFacility: string;
  unicommerceFacilityName: string;
  odooWarehouseId: number;
  odooWarehouseName: string;
  odooStockLocationId: number;
}

export interface SyncResult {
  success: boolean;
  operation: string;
  timestamp: string;
  details: string;
  recordsProcessed: number;
  errors: string[];
}

export interface Discrepancy {
  sku: string;
  warehouse: string;
  unicommerceQty: number;
  odooQty: number;
  difference: number;
  detectedAt: string;
}
