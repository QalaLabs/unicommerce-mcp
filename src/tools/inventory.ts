import { z } from "zod";
import { UnicommerceClient } from "../client.js";
import { registerTool } from "./index.js";

export function registerInventoryTools(client: UnicommerceClient) {
  registerTool(
    "inventory_get_snapshot",
    "Get current inventory snapshot for SKUs",
    {
      sku: z.string().optional().describe("Filter by SKU"),
      facilityCode: z.string().optional().describe("Filter by facility"),
      page: z.string().optional().describe("Page number"),
      size: z.string().optional().describe("Page size"),
    },
    async (args) => {
      const params: Record<string, string> = {};
      for (const [k, v] of Object.entries(args)) {
        if (v !== undefined) params[k] = String(v);
      }
      return await client.getInventorySnapshot(params);
    }
  );

  registerTool(
    "inventory_adjust",
    "Adjust inventory for a single SKU",
    {
      sku: z.string().describe("SKU code"),
      facilityCode: z.string().describe("Facility code"),
      quantity: z.number().describe("New quantity (absolute, not delta)"),
      reason: z.string().optional().describe("Adjustment reason"),
    },
    async (args) => {
      return await client.adjustInventory(args);
    }
  );

  registerTool(
    "inventory_bulk_adjust",
    "Bulk adjust inventory for multiple SKUs",
    {
      facilityCode: z.string().describe("Facility code"),
      inventoryData: z.array(
        z.object({
          sku: z.string().describe("SKU code"),
          quantity: z.number().describe("New quantity"),
          reason: z.string().optional().describe("Adjustment reason"),
        })
      ).describe("List of inventory adjustments"),
    },
    async (args) => {
      return await client.bulkAdjustInventory(args);
    }
  );

  registerTool(
    "inventory_mark_found",
    "Mark inventory as found during cycle count",
    {
      facilityCode: z.string().describe("Facility code"),
      sku: z.string().describe("SKU code"),
      quantity: z.number().describe("Found quantity"),
    },
    async (args) => {
      return await client.markInventoryFound(args);
    }
  );

  registerTool(
    "inventory_get_nearby_store",
    "Get nearby store inventory for store pickup / store transfer",
    {
      pincode: z.string().describe("Pincode to search near"),
      sku: z.string().optional().describe("Filter by SKU"),
      radius: z.string().optional().describe("Search radius"),
    },
    async (args) => {
      const params: Record<string, string> = {};
      for (const [k, v] of Object.entries(args)) {
        if (v !== undefined) params[k] = String(v);
      }
      return await client.getNearbyStoreInventory(params);
    }
  );
}
