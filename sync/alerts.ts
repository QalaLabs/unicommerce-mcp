import { SyncConfig, Discrepancy, SyncResult } from "./types.js";

export class Alerter {
  private config: SyncConfig;

  constructor(config: SyncConfig) {
    this.config = config;
  }

  async sendDiscrepancyAlert(discrepancies: Discrepancy[]): Promise<void> {
    const lines = discrepancies.map(
      (d) => `• ${d.sku} @ ${d.warehouse}: UC=${d.unicommerceQty} Odoo=${d.odooQty} (diff ${d.difference > 0 ? "+" : ""}${d.difference})`
    );

    const message = [
      `⚠️ STOCK DISCREPANCY ALERT`,
      `Threshold: >= ${this.config.sync.discrepancyThreshold} units`,
      `Found ${discrepancies.length} SKUs with discrepancies`,
      ``,
      ...lines,
      ``,
      `Detected: ${new Date().toISOString()}`,
    ].join("\n");

    await this.sendRaw(message);
  }

  async sendSyncFailureAlert(result: SyncResult): Promise<void> {
    const message = [
      `❌ SYNC FAILURE`,
      `Operation: ${result.operation}`,
      `Time: ${result.timestamp}`,
      `Records processed: ${result.recordsProcessed}`,
      `Errors: ${result.errors.length}`,
      ``,
      ...result.errors.map((e) => `• ${e}`),
    ].join("\n");

    await this.send(message);
  }

  async sendSyncSuccessAlert(result: SyncResult): Promise<void> {
    if (result.errors.length > 0) {
      await this.sendSyncFailureAlert(result);
      return;
    }

    const message = [
      `✅ SYNC COMPLETED`,
      `Operation: ${result.operation}`,
      `Time: ${result.timestamp}`,
      `Records processed: ${result.recordsProcessed}`,
    ].join("\n");

    await this.send(message);
  }

  async sendRaw(text: string): Promise<void> {
    await Promise.all([
      this.sendWhatsApp(text),
      this.sendWebhook(text),
    ]);
  }

  private async sendWhatsApp(message: string): Promise<void> {
    if (!this.config.alerts.whatsapp.enabled) return;

    const { apiUrl, apiToken, toPhone } = this.config.alerts.whatsapp;
    if (!apiUrl || !apiToken || !toPhone) return;

    try {
      await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiToken}`,
        },
        body: JSON.stringify({
          to: toPhone,
          type: "text",
          text: { body: message },
        }),
      });
    } catch (err) {
      console.error("WhatsApp send failed:", (err as Error).message);
    }
  }

  private async sendWebhook(message: string): Promise<void> {
    if (!this.config.alerts.webhook?.url) return;

    try {
      await fetch(this.config.alerts.webhook.url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: message,
          timestamp: new Date().toISOString(),
          source: "unicommerce-sync",
        }),
      });
    } catch (err) {
      console.error("Webhook send failed:", (err as Error).message);
    }
  }
}
