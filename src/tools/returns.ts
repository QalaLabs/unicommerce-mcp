import { z } from "zod";
import { UnicommerceClient } from "../client.js";
import { registerTool } from "./index.js";

export function registerReturnsTools(client: UnicommerceClient) {
  registerTool(
    "returns_mark_returned",
    "Mark an order item as returned",
    {
      saleOrderCode: z.string().describe("Sale order code"),
      sku: z.string().describe("Returned SKU code"),
      quantity: z.number().describe("Returned quantity"),
      reason: z.string().optional().describe("Return reason"),
      condition: z.string().optional().describe("Item condition"),
      returnDate: z.string().optional().describe("Return date (yyyy-MM-dd)"),
    },
    async (args) => {
      return await client.markReturned(args);
    }
  );

  registerTool(
    "returns_reverse_pickup",
    "Schedule a reverse pickup for a return",
    {
      saleOrderCode: z.string().describe("Sale order code"),
      sku: z.string().describe("SKU code for pickup"),
      quantity: z.number().describe("Quantity for pickup"),
      pickupAddress: z.object({
        line1: z.string(),
        line2: z.string().optional(),
        city: z.string(),
        state: z.string(),
        pincode: z.string(),
      }).describe("Pickup address"),
      pickupDate: z.string().optional().describe("Preferred pickup date"),
      pickupSlot: z.string().optional().describe("Preferred time slot"),
      shippingProvider: z.string().optional().describe("Shipping provider"),
    },
    async (args) => {
      return await client.reversePickup(args);
    }
  );

  registerTool(
    "returns_get_alternate_items",
    "Get alternate items configured for returns/exchange",
    {
      sku: z.string().optional().describe("Filter by SKU"),
      page: z.string().optional().describe("Page number"),
      size: z.string().optional().describe("Page size"),
    },
    async (args) => {
      const params: Record<string, string> = {};
      for (const [k, v] of Object.entries(args)) {
        if (v !== undefined) params[k] = String(v);
      }
      return await client.getAlternateItems(params);
    }
  );

  registerTool(
    "returns_set_alternate_item",
    "Set an alternate item for exchange/returns",
    {
      originalSku: z.string().describe("Original SKU code"),
      alternateSku: z.string().describe("Alternate SKU code for exchange"),
    },
    async (args) => {
      return await client.setAlternateItem(args);
    }
  );
}
