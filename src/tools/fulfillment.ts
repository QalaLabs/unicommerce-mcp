import { z } from "zod";
import { UnicommerceClient } from "../client.js";
import { registerTool } from "./index.js";

export function registerFulfillmentTools(client: UnicommerceClient) {
  registerTool(
    "fulfillment_search_packages",
    "Search shipping packages",
    {
      code: z.string().optional().describe("Package code"),
      orderCode: z.string().optional().describe("Filter by sale order code"),
      status: z.string().optional().describe("Package status"),
      fromDate: z.string().optional().describe("Start date (yyyy-MM-dd)"),
      toDate: z.string().optional().describe("End date (yyyy-MM-dd)"),
      page: z.string().optional().describe("Page number"),
      size: z.string().optional().describe("Page size"),
    },
    async (args) => {
      const params: Record<string, string> = {};
      for (const [k, v] of Object.entries(args)) {
        if (v !== undefined) params[k] = String(v);
      }
      return await client.searchShippingPackages(params);
    }
  );

  registerTool(
    "fulfillment_get_package",
    "Get a single shipping package by code",
    { code: z.string().describe("Shipping package code") },
    async (args) => {
      return await client.getShippingPackage(args.code as string);
    }
  );

  registerTool(
    "fulfillment_create_package",
    "Create a shipping package for an order",
    {
      saleOrderCode: z.string().describe("Sale order code"),
      facilityCode: z.string().describe("Facility code"),
      items: z.array(
        z.object({
          sku: z.string().describe("SKU code"),
          quantity: z.number().describe("Quantity"),
        })
      ).describe("Items to ship"),
      shippingProvider: z.string().optional().describe("Shipping provider code"),
      trackingNumber: z.string().optional().describe("Tracking number"),
      weight: z.number().optional().describe("Package weight in grams"),
      length: z.number().optional().describe("Length in cm"),
      breadth: z.number().optional().describe("Breadth in cm"),
      height: z.number().optional().describe("Height in cm"),
    },
    async (args) => {
      return await client.createShippingPackage(args);
    }
  );

  registerTool(
    "fulfillment_generate_label",
    "Generate shipping label for a package",
    { packageCode: z.string().describe("Shipping package code") },
    async (args) => {
      return await client.generateLabel(args.packageCode as string);
    }
  );

  registerTool(
    "fulfillment_create_manifest",
    "Create a manifest for shipping packages",
    {
      facilityCode: z.string().describe("Facility code"),
      packageCodes: z.array(z.string()).describe("List of package codes"),
      shippingProvider: z.string().optional().describe("Shipping provider"),
    },
    async (args) => {
      return await client.createManifest(args);
    }
  );

  registerTool(
    "fulfillment_get_tracking",
    "Get tracking information for shipments",
    {
      trackingNumber: z.string().optional().describe("Tracking number"),
      packageCode: z.string().optional().describe("Package code"),
      orderCode: z.string().optional().describe("Sale order code"),
    },
    async (args) => {
      const params: Record<string, string> = {};
      for (const [k, v] of Object.entries(args)) {
        if (v !== undefined) params[k] = String(v);
      }
      return await client.getTracking(params);
    }
  );

  registerTool(
    "fulfillment_get_picklists",
    "Get picklists",
    {
      facilityCode: z.string().optional().describe("Filter by facility"),
      status: z.string().optional().describe("Picklist status"),
      page: z.string().optional().describe("Page number"),
      size: z.string().optional().describe("Page size"),
    },
    async (args) => {
      const params: Record<string, string> = {};
      for (const [k, v] of Object.entries(args)) {
        if (v !== undefined) params[k] = String(v);
      }
      return await client.getPicklists(params);
    }
  );

  registerTool(
    "fulfillment_create_picklist",
    "Create a picklist for order fulfillment",
    {
      facilityCode: z.string().describe("Facility code"),
      orderCodes: z.array(z.string()).describe("Sale order codes to include"),
    },
    async (args) => {
      return await client.createPicklist(args);
    }
  );

  registerTool(
    "fulfillment_get_invoices",
    "Search invoices",
    {
      code: z.string().optional().describe("Invoice code"),
      orderCode: z.string().optional().describe("Filter by order code"),
      status: z.string().optional().describe("Invoice status"),
      page: z.string().optional().describe("Page number"),
      size: z.string().optional().describe("Page size"),
    },
    async (args) => {
      const params: Record<string, string> = {};
      for (const [k, v] of Object.entries(args)) {
        if (v !== undefined) params[k] = String(v);
      }
      return await client.getInvoices(params);
    }
  );

  registerTool(
    "fulfillment_create_invoice",
    "Create an invoice for a shipping package",
    {
      shippingPackageCode: z.string().describe("Shipping package code"),
      invoiceNumber: z.string().describe("Invoice number"),
      invoiceDate: z.string().describe("Invoice date (yyyy-MM-dd)"),
      items: z.array(
        z.object({
          sku: z.string().describe("SKU code"),
          quantity: z.number().describe("Quantity"),
          unitPrice: z.number().describe("Unit price"),
          taxPercentage: z.number().optional().describe("Tax %"),
          discount: z.number().optional().describe("Discount amount"),
        })
      ).describe("Invoice line items"),
    },
    async (args) => {
      return await client.createInvoice(args);
    }
  );
}
