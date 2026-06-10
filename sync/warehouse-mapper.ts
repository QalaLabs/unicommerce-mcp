import fs from "fs";
import path from "path";
import { OdooClient } from "./odoo-client.js";
import { UnicommerceClient } from "../src/client.js";
import { WarehouseMapping } from "./types.js";

const MAPPING_FILE = path.resolve(process.cwd(), "data", "warehouse-mapping.json");

export class WarehouseMapper {
  private mappings: WarehouseMapping[] = [];
  private odoo: OdooClient;
  private unicommerce: UnicommerceClient;

  constructor(odoo: OdooClient, unicommerce: UnicommerceClient) {
    this.odoo = odoo;
    this.unicommerce = unicommerce;
    this.load();
  }

  private load(): void {
    if (fs.existsSync(MAPPING_FILE)) {
      this.mappings = JSON.parse(fs.readFileSync(MAPPING_FILE, "utf-8"));
    }
  }

  save(): void {
    fs.writeFileSync(MAPPING_FILE, JSON.stringify(this.mappings, null, 2), "utf-8");
  }

  getAll(): WarehouseMapping[] {
    return this.mappings;
  }

  getByFacility(code: string): WarehouseMapping | undefined {
    return this.mappings.find((m) => m.unicommerceFacility === code);
  }

  getByOdooWarehouse(id: number): WarehouseMapping | undefined {
    return this.mappings.find((m) => m.odooWarehouseId === id);
  }

  add(mapping: WarehouseMapping): void {
    const existing = this.mappings.findIndex(
      (m) => m.unicommerceFacility === mapping.unicommerceFacility
    );
    if (existing >= 0) {
      this.mappings[existing] = mapping;
    } else {
      this.mappings.push(mapping);
    }
    this.save();
  }

  async discoverAndMap(): Promise<WarehouseMapping[]> {
    const [facilities, warehouses] = await Promise.all([
      this.unicommerce.searchFacilities() as Promise<unknown>,
      this.odoo.getWarehouses(),
    ]);

    const facilityList = (facilities as { content?: Array<Record<string, unknown>> })?.content ||
      (facilities as Array<Record<string, unknown>>) || [];

    const warehouseList = warehouses as Array<Record<string, unknown>>;

    const newMappings: WarehouseMapping[] = [];

    for (const facility of (facilityList as Array<Record<string, unknown>>)) {
      const facilityCode = (facility.code || facility.name) as string;
      const facilityName = facility.name as string;

      const warehouse = warehouseList.find(
        (w) =>
          (w.code as string)?.toLowerCase() === facilityCode.toLowerCase() ||
          (w.name as string)?.toLowerCase().includes(facilityName.toLowerCase())
      );

      if (warehouse) {
        const whId = warehouse.id as number;
        const locationId = warehouse.lot_stock_id
          ? (warehouse.lot_stock_id as number[])[0]
          : await this.odoo.getStockLocationId(whId);

        newMappings.push({
          unicommerceFacility: facilityCode,
          unicommerceFacilityName: facilityName,
          odooWarehouseId: whId,
          odooWarehouseName: warehouse.name as string,
          odooStockLocationId: locationId,
        });
      }
    }

    this.mappings = newMappings;
    this.save();
    return this.mappings;
  }
}
