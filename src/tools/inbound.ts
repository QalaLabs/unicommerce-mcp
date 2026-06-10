import { z } from "zod";
import { UnicommerceClient } from "../client.js";
import { registerTool } from "./index.js";

export function registerInboundTools(client: UnicommerceClient) {
  registerTool(
    "inbound_get_vendors",
    "Search vendors/suppliers",
    {
      code: z.string().optional().describe("Filter by vendor code"),
      name: z.string().optional().describe("Filter by vendor name"),
      page: z.string().optional().describe("Page number"),
      size: z.string().optional().describe("Page size"),
    },
    async (args) => {
      const params: Record<string, string> = {};
      for (const [k, v] of Object.entries(args)) {
        if (v !== undefined) params[k] = String(v);
      }
      return await client.getVendors(params);
    }
  );

  registerTool(
    "inbound_create_vendor",
    "Create a new vendor/supplier",
    {
      code: z.string().describe("Vendor code (unique)"),
      name: z.string().describe("Vendor name"),
      email: z.string().optional().describe("Vendor email"),
      phone: z.string().optional().describe("Vendor phone"),
      gstin: z.string().optional().describe("GSTIN"),
      address: z.object({
        line1: z.string(),
        line2: z.string().optional(),
        city: z.string(),
        state: z.string(),
        pincode: z.string(),
      }).optional().describe("Vendor address"),
    },
    async (args) => {
      return await client.createVendor(args);
    }
  );

  registerTool(
    "inbound_search_purchase_orders",
    "Search purchase orders",
    {
      code: z.string().optional().describe("PO code"),
      vendorCode: z.string().optional().describe("Filter by vendor"),
      facilityCode: z.string().optional().describe("Filter by facility"),
      status: z.string().optional().describe("PO status"),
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
      return await client.searchPurchaseOrders(params);
    }
  );

  registerTool(
    "inbound_get_purchase_order",
    "Get purchase order details by code",
    { code: z.string().describe("Purchase order code") },
    async (args) => {
      return await client.getPurchaseOrder(args.code as string);
    }
  );

  registerTool(
    "inbound_create_purchase_order",
    "Create a new purchase order",
    {
      code: z.string().describe("PO code (unique)"),
      vendorCode: z.string().describe("Vendor code"),
      facilityCode: z.string().describe("Receiving facility"),
      expectedDate: z.string().optional().describe("Expected delivery date"),
      items: z.array(
        z.object({
          sku: z.string().describe("SKU code"),
          quantity: z.number().describe("Quantity ordered"),
          unitPrice: z.number().optional().describe("Unit price"),
        })
      ).describe("PO line items"),
      notes: z.string().optional().describe("PO notes"),
    },
    async (args) => {
      return await client.createPurchaseOrder(args);
    }
  );

  registerTool(
    "inbound_get_grns",
    "Search Goods Received Notes (GRN)",
    {
      code: z.string().optional().describe("GRN code"),
      poCode: z.string().optional().describe("Filter by PO code"),
      facilityCode: z.string().optional().describe("Filter by facility"),
      status: z.string().optional().describe("GRN status"),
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
      return await client.getGRNs(params);
    }
  );

  registerTool(
    "inbound_create_grn",
    "Create a Goods Received Note (GRN) for a purchase order",
    {
      poCode: z.string().describe("Purchase order code"),
      facilityCode: z.string().describe("Receiving facility code"),
      receivedDate: z.string().describe("Date received (yyyy-MM-dd)"),
      items: z.array(
        z.object({
          sku: z.string().describe("SKU code"),
          receivedQuantity: z.number().describe("Quantity received"),
          acceptedQuantity: z.number().describe("Quantity accepted"),
          rejectedQuantity: z.number().optional().describe("Quantity rejected"),
          rejectionReason: z.string().optional().describe("Rejection reason"),
        })
      ).describe("Received items"),
      notes: z.string().optional().describe("GRN notes"),
    },
    async (args) => {
      return await client.createGRN(args);
    }
  );
}
