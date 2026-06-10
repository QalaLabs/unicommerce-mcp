import fs from "fs";
import path from "path";
import { SyncConfig } from "./types.js";

export function loadSyncConfig(configPath?: string): SyncConfig {
  const defaultConfigPath = path.resolve(
    process.cwd(),
    "config",
    "sync-config.json"
  );
  const resolvedPath = configPath || defaultConfigPath;

  let fileConfig: Partial<SyncConfig> = {};
  if (fs.existsSync(resolvedPath)) {
    fileConfig = JSON.parse(fs.readFileSync(resolvedPath, "utf-8"));
  }

  return {
    unicommerce: {
      tenant: process.env.UNICOMMERCE_TENANT || fileConfig.unicommerce?.tenant || "",
      clientId: process.env.UNICOMMERCE_CLIENT_ID || fileConfig.unicommerce?.clientId || "",
      clientSecret: process.env.UNICOMMERCE_CLIENT_SECRET || fileConfig.unicommerce?.clientSecret || "",
      username: process.env.UNICOMMERCE_USERNAME || fileConfig.unicommerce?.username || "",
      password: process.env.UNICOMMERCE_PASSWORD || fileConfig.unicommerce?.password || "",
      facilityCode: process.env.UNICOMMERCE_FACILITY_CODE || fileConfig.unicommerce?.facilityCode,
    },
    odoo: {
      url: process.env.ODOO_URL || fileConfig.odoo?.url || "",
      database: process.env.ODOO_DATABASE || fileConfig.odoo?.database || "",
      username: process.env.ODOO_USERNAME || fileConfig.odoo?.username || "",
      password: process.env.ODOO_PASSWORD || fileConfig.odoo?.password || "",
    },
    sync: {
      schedule: process.env.SYNC_SCHEDULE || fileConfig.sync?.schedule || "0 7 * * *",
      discrepancyThreshold: parseInt(process.env.DISCREPANCY_THRESHOLD || "10", 10),
      defaultUnicommerceFacility: process.env.DEFAULT_FACILITY || fileConfig.sync?.defaultUnicommerceFacility || "",
      defaultOdooWarehouse: process.env.DEFAULT_WAREHOUSE || fileConfig.sync?.defaultOdooWarehouse || "",
      odooStockLocationId: fileConfig.sync?.odooStockLocationId,
      retryAttempts: parseInt(process.env.SYNC_RETRY_ATTEMPTS || "3", 10),
      retryDelayMs: parseInt(process.env.SYNC_RETRY_DELAY_MS || "5000", 10),
    },
    alerts: {
      whatsapp: {
        enabled: process.env.WHATSAPP_ENABLED === "true" || fileConfig.alerts?.whatsapp?.enabled || false,
        apiUrl: process.env.WHATSAPP_API_URL || fileConfig.alerts?.whatsapp?.apiUrl,
        apiToken: process.env.WHATSAPP_API_TOKEN || fileConfig.alerts?.whatsapp?.apiToken,
        toPhone: process.env.WHATSAPP_TO_PHONE || fileConfig.alerts?.whatsapp?.toPhone,
      },
      webhook: fileConfig.alerts?.webhook,
    },
    fallback: {
      dir: process.env.FALLBACK_DIR || fileConfig.fallback?.dir || path.resolve(process.cwd(), "data", "fallback"),
      enabled: process.env.FALLBACK_ENABLED !== "false" && (fileConfig.fallback?.enabled ?? true),
    },
    dashboard: {
      googleSheets: {
        enabled: process.env.GSHEETS_ENABLED === "true" || fileConfig.dashboard?.googleSheets?.enabled || false,
        sheetId: process.env.GSHEETS_SHEET_ID || fileConfig.dashboard?.googleSheets?.sheetId,
        credentials: process.env.GSHEETS_CREDENTIALS || fileConfig.dashboard?.googleSheets?.credentials,
      },
    },
  };
}
