import { z } from "zod";
import { UnicommerceClient } from "../client.js";
import { registerTool } from "./index.js";

export function registerProductTools(client: UnicommerceClient) {
  registerTool(
    "product_get_categories",
    "Get all product categories",
    {},
    async () => {
      return await client.getCategories();
    }
  );

  registerTool(
    "product_get_category",
    "Get category details by code",
    { code: z.string().describe("Category code") },
    async (args) => {
      return await client.getCategory(args.code as string);
    }
  );

  registerTool(
    "product_search_items",
    "Search for product items/SKUs with optional filters",
    {
      sku: z.string().optional().describe("Filter by SKU"),
      name: z.string().optional().describe("Filter by item name"),
      categoryCode: z.string().optional().describe("Filter by category code"),
      brand: z.string().optional().describe("Filter by brand"),
      page: z.string().optional().describe("Page number"),
      size: z.string().optional().describe("Page size"),
    },
    async (args) => {
      const params: Record<string, string> = {};
      for (const [k, v] of Object.entries(args)) {
        if (v !== undefined) params[k] = String(v);
      }
      return await client.searchItems(params);
    }
  );

  registerTool(
    "product_get_item",
    "Get a single item/SKU by its code",
    { sku: z.string().describe("SKU code") },
    async (args) => {
      return await client.getItem(args.sku as string);
    }
  );

  registerTool(
    "product_create_item",
    "Create a new product item/SKU",
    {
      sku: z.string().describe("SKU code"),
      name: z.string().describe("Item name"),
      categoryCode: z.string().optional().describe("Category code"),
      brand: z.string().optional().describe("Brand name"),
      mrp: z.number().optional().describe("Maximum Retail Price"),
      sellingPrice: z.number().optional().describe("Selling price"),
      weight: z.number().optional().describe("Weight in grams"),
      hsnCode: z.string().optional().describe("HSN code"),
      taxPercentage: z.number().optional().describe("Tax percentage"),
      attributes: z.record(z.string(), z.unknown()).optional().describe("Custom attributes"),
    },
    async (args) => {
      return await client.createItem(args);
    }
  );
  registerTool(
    "product_update_item",
    "Update an existing product item/SKU",
    {
      sku: z.string().describe("SKU code to update"),
      name: z.string().optional().describe("Item name"),
      brand: z.string().optional().describe("Brand name"),
      mrp: z.number().optional().describe("Maximum Retail Price"),
      sellingPrice: z.number().optional().describe("Selling price"),
      weight: z.number().optional().describe("Weight in grams"),
      hsnCode: z.string().optional().describe("HSN code"),
      taxPercentage: z.number().optional().describe("Tax percentage"),
    },
    async (args) => {
      const { sku: skuRaw, ...data } = args;
      const sku = skuRaw as string;
      return await client.updateItem(sku, data);
    }
  );

  registerTool(
    "product_get_channel_item_types",
    "Get channel-specific item type mappings",
    {},
    async () => {
      return await client.getChannelItemTypes();
    }
  );
}
