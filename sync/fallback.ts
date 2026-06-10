import fs from "fs";
import path from "path";
import { stringify } from "csv-stringify/sync";
import { parse } from "csv-parse/sync";
import { SyncConfig, StockRecord, OrderRecord, FulfilmentRecord } from "./types.js";

export class FileFallback {
  private dir: string;
  private enabled: boolean;

  constructor(config: SyncConfig) {
    this.dir = config.fallback.dir;
    this.enabled = config.fallback.enabled;
    if (this.enabled && !fs.existsSync(this.dir)) {
      fs.mkdirSync(this.dir, { recursive: true });
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  // ── Stock ──
  async saveStockSnapshot(records: StockRecord[]): Promise<string> {
    const filePath = path.join(
      this.dir,
      `stock-snapshot-${new Date().toISOString().slice(0, 10)}.csv`
    );
    const csv = stringify(records, { header: true });
    fs.writeFileSync(filePath, csv, "utf-8");
    return filePath;
  }

  async readStockSnapshot(filePath?: string): Promise<StockRecord[]> {
    if (!filePath) {
      const files = fs.readdirSync(this.dir)
        .filter((f) => f.startsWith("stock-snapshot-"))
        .sort()
        .reverse();
      if (files.length === 0) return [];
      filePath = path.join(this.dir, files[0]);
    }
    const raw = fs.readFileSync(filePath, "utf-8");
    return parse(raw, { columns: true, skip_empty_lines: true }) as StockRecord[];
  }

  // ── Orders ──
  async saveOrders(records: OrderRecord[]): Promise<string> {
    const filePath = path.join(
      this.dir,
      `orders-${new Date().toISOString().slice(0, 10)}.csv`
    );
    const flat = records.map((r) => ({
      code: r.code,
      channel: r.channel,
      channel_order_code: r.channelOrderCode,
      customer_name: r.customer.name,
      customer_email: r.customer.email || "",
      customer_phone: r.customer.phone || "",
      status: r.status,
      items: JSON.stringify(r.items),
      created_date: r.createdDate,
    }));
    const csv = stringify(flat, { header: true });
    fs.writeFileSync(filePath, csv, "utf-8");
    return filePath;
  }

  async readOrders(filePath?: string): Promise<OrderRecord[]> {
    if (!filePath) {
      const files = fs.readdirSync(this.dir)
        .filter((f) => f.startsWith("orders-"))
        .sort()
        .reverse();
      if (files.length === 0) return [];
      filePath = path.join(this.dir, files[0]);
    }
    const raw = fs.readFileSync(filePath, "utf-8");
    const records = parse(raw, { columns: true, skip_empty_lines: true }) as Array<Record<string, string>>;
    return records.map((r) => ({
      code: r.code,
      channel: r.channel,
      channelOrderCode: r.channel_order_code,
      customer: {
        name: r.customer_name,
        email: r.customer_email,
        phone: r.customer_phone,
      },
      items: JSON.parse(r.items || "[]"),
      status: r.status,
      createdDate: r.created_date,
    }));
  }

  // ── Fulfilment ──
  async saveFulfilments(records: FulfilmentRecord[]): Promise<string> {
    const filePath = path.join(
      this.dir,
      `fulfilments-${new Date().toISOString().slice(0, 10)}.csv`
    );
    const flat = records.map((r) => ({
      package_code: r.packageCode,
      order_code: r.orderCode,
      status: r.status,
      tracking_number: r.trackingNumber || "",
      shipping_provider: r.shippingProvider || "",
      items: JSON.stringify(r.items),
      created_date: r.createdDate,
    }));
    const csv = stringify(flat, { header: true });
    fs.writeFileSync(filePath, csv, "utf-8");
    return filePath;
  }

  async readFulfilments(filePath?: string): Promise<FulfilmentRecord[]> {
    if (!filePath) {
      const files = fs.readdirSync(this.dir)
        .filter((f) => f.startsWith("fulfilments-"))
        .sort()
        .reverse();
      if (files.length === 0) return [];
      filePath = path.join(this.dir, files[0]);
    }
    const raw = fs.readFileSync(filePath, "utf-8");
    const records = parse(raw, { columns: true, skip_empty_lines: true }) as Array<Record<string, string>>;
    return records.map((r) => ({
      packageCode: r.package_code,
      orderCode: r.order_code,
      status: r.status,
      trackingNumber: r.tracking_number,
      shippingProvider: r.shipping_provider,
      items: JSON.parse(r.items || "[]"),
      createdDate: r.created_date,
    }));
  }

  getUnsyncedFiles(): string[] {
    if (!fs.existsSync(this.dir)) return [];
    const markerFile = path.join(this.dir, ".synced");
    const synced = fs.existsSync(markerFile)
      ? new Set(fs.readFileSync(markerFile, "utf-8").split("\n").filter(Boolean))
      : new Set<string>();

    return fs.readdirSync(this.dir)
      .filter((f) => f.endsWith(".csv") && !synced.has(f))
      .map((f) => path.join(this.dir, f));
  }

  markSynced(filePath: string): void {
    const markerFile = path.join(this.dir, ".synced");
    fs.appendFileSync(markerFile, `${path.basename(filePath)}\n`, "utf-8");
  }
}
