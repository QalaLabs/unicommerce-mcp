import fs from "fs";
import path from "path";
import { parse } from "csv-parse/sync";
import { stringify } from "csv-stringify/sync";
import { SkuMapping } from "./types.js";

const MAPPING_FILE = path.resolve(process.cwd(), "data", "sku-mapping.csv");

export class SkuMapper {
  private mappings: SkuMapping[] = [];
  private loaded = false;

  private load(): void {
    if (this.loaded) return;
    if (fs.existsSync(MAPPING_FILE)) {
      const raw = fs.readFileSync(MAPPING_FILE, "utf-8").trim();
      if (!raw) {
        this.loaded = true;
        return;
      }
      const records = parse(raw, { columns: true, skip_empty_lines: true, relax_column_count: true });
      this.mappings = (records as Array<Record<string, string>>).map((r) => ({
        unicommerceSku: r.unicommerce_sku || "",
        odooProductId: parseInt(r.odoo_product_id || "0", 10),
        odooProductName: r.odoo_product_name || "",
        warehouseMapping: {},
      }));
    }
    this.loaded = true;
  }

  getAll(): SkuMapping[] {
    this.load();
    return this.mappings;
  }

  getByUnicommerceSku(sku: string): SkuMapping | undefined {
    this.load();
    return this.mappings.find((m) => m.unicommerceSku === sku);
  }

  getByOdooProductId(id: number): SkuMapping | undefined {
    this.load();
    return this.mappings.find((m) => m.odooProductId === id);
  }

  add(mapping: SkuMapping): void {
    this.load();
    const existing = this.mappings.findIndex((m) => m.unicommerceSku === mapping.unicommerceSku);
    if (existing >= 0) {
      this.mappings[existing] = mapping;
    } else {
      this.mappings.push(mapping);
    }
    this.save();
  }

  addBatch(mappings: SkuMapping[]): void {
    for (const m of mappings) this.add(m);
  }

  remove(sku: string): void {
    this.load();
    this.mappings = this.mappings.filter((m) => m.unicommerceSku !== sku);
    this.save();
  }

  save(): void {
    const records = this.mappings.map((m) => ({
      unicommerce_sku: m.unicommerceSku,
      odoo_product_id: m.odooProductId.toString(),
      odoo_product_name: m.odooProductName,
    }));
    const csv = stringify(records, { header: true });
    fs.writeFileSync(MAPPING_FILE, csv, "utf-8");
  }

  findOrphanSkus(unicommerceSkus: string[], odooProductIds: number[]): {
    missingInOdoo: string[];
    missingInUnicommerce: number[];
  } {
    this.load();
    const mappedSkuSet = new Set(this.mappings.map((m) => m.unicommerceSku));
    const mappedProductSet = new Set(this.mappings.map((m) => m.odooProductId));

    const missingInOdoo = unicommerceSkus.filter((s) => !mappedSkuSet.has(s));
    const missingInUnicommerce = odooProductIds.filter((id) => !mappedProductSet.has(id));

    return { missingInOdoo, missingInUnicommerce };
  }

  findDuplicateSkus(): Array<{ sku: string; count: number }> {
    this.load();
    const counts = new Map<string, number>();
    for (const m of this.mappings) {
      counts.set(m.unicommerceSku, (counts.get(m.unicommerceSku) || 0) + 1);
    }
    return Array.from(counts.entries())
      .filter(([_, count]) => count > 1)
      .map(([sku, count]) => ({ sku, count }));
  }

  async autoMapFromSystems(
    unicommerceItems: Array<{ sku: string; name?: string }>,
    odooProducts: Array<{ id: number; default_code: string; name: string }>
  ): Promise<SkuMapping[]> {
    const odooBySku = new Map(odooProducts.map((p) => [p.default_code, p]));
    const newMappings: SkuMapping[] = [];

    for (const item of unicommerceItems) {
      const odooProduct = odooBySku.get(item.sku);
      if (odooProduct) {
        newMappings.push({
          unicommerceSku: item.sku,
          odooProductId: odooProduct.id,
          odooProductName: odooProduct.name,
          warehouseMapping: {},
        });
      }
    }

    this.addBatch(newMappings);
    return newMappings;
  }
}
