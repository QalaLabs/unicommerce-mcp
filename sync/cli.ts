#!/usr/bin/env node

import { loadSyncConfig } from "./config.js";
import { SyncOrchestrator } from "./orchestrator.js";
import { SyncScheduler } from "./scheduler.js";
import { Alerter } from "./alerts.js";

async function main() {
  const args = process.argv.slice(2);
  const command = args[0] || "help";

  if (command === "help" || !command) {
    showHelp();
    return;
  }

  const config = loadSyncConfig();
  const orchestrator = new SyncOrchestrator(config);

  switch (command) {
    case "sync": {
      const result = await orchestrator.runFullSync();
      console.log("Stock:", JSON.stringify(result.stock, null, 2));
      console.log("Orders:", JSON.stringify(result.orders, null, 2));
      console.log("Returns:", JSON.stringify(result.returns, null, 2));
      console.log(`Discrepancies found: ${result.discrepancies}`);
      break;
    }

    case "sync-stock": {
      const facility = args[1];
      const result = await orchestrator.runStockSync(facility);
      console.log(JSON.stringify(result, null, 2));
      break;
    }

    case "sync-orders": {
      const days = parseInt(args[1] || "1", 10);
      const result = await orchestrator.runOrderSync(days);
      console.log(JSON.stringify(result, null, 2));
      break;
    }

    case "sync-fulfilments": {
      const days = parseInt(args[1] || "1", 10);
      const result = await orchestrator.runFulfilmentSync(days);
      console.log(JSON.stringify(result, null, 2));
      break;
    }

    case "sync-returns": {
      const days = parseInt(args[1] || "7", 10);
      const result = await orchestrator.runReturnsSync(days);
      console.log(JSON.stringify(result, null, 2));
      break;
    }

    case "discover": {
      await orchestrator.discoverMappings();
      console.log("Mapping discovery complete");
      break;
    }

    case "check": {
      const count = await orchestrator.runDiscrepancyCheck();
      console.log(`Found ${count} discrepancies`);
      break;
    }

    case "report": {
      const report = await orchestrator.generateWeeklyReport();
      console.log(report);
      break;
    }

    case "schedule": {
      const scheduler = new SyncScheduler(orchestrator, config);
      scheduler.start();
      console.log(`Scheduler started with schedule: "${config.sync.schedule}"`);
      console.log("Press Ctrl+C to stop");
      process.on("SIGINT", () => {
        scheduler.stop();
        process.exit(0);
      });
      await new Promise(() => {});
      break;
    }

    case "health": {
      const alerter = new Alerter(config);
      await alerter.sendRaw("Unicommerce Sync: Health check OK");
      console.log("Health check sent");
      break;
    }

    default:
      showHelp();
  }
}

function showHelp(): void {
  console.log(`
Usage: npm run <command> or tsx sync/cli.ts <command> [options]

Commands:
  sync                  Run full sync (stock + orders + returns + discrepancies)
  sync-stock [facility] Sync stock for all or specific warehouse
  sync-orders [days]    Pull new orders from last N days (default: 1)
  sync-fulfilments [days] Push fulfilment status from last N days
  sync-returns [days]   Sync returns from last N days (default: 7)
  discover              Auto-discover warehouse and SKU mappings
  check                 Check for stock discrepancies
  report                Generate weekly data health report
  schedule              Start the scheduled cron daemon
  health                Send health check alert

Environment variables:
  UNICOMMERCE_TENANT, UNICOMMERCE_CLIENT_ID, UNICOMMERCE_CLIENT_SECRET,
  UNICOMMERCE_USERNAME, UNICOMMERCE_PASSWORD, UNICOMMERCE_FACILITY_CODE,
  ODOO_URL, ODOO_DATABASE, ODOO_USERNAME, ODOO_PASSWORD,
  WHATSAPP_API_URL, WHATSAPP_API_TOKEN, WHATSAPP_TO_PHONE,
  SYNC_SCHEDULE (cron), DISCREPANCY_THRESHOLD (default: 10)

Config file: config/sync-config.json (overrides env vars)
`);
}

main().catch((err) => {
  console.error("CLI error:", err);
  process.exit(1);
});
