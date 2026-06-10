import { z } from "zod";
import { UnicommerceClient } from "../client.js";
import { registerTool } from "./index.js";

export function registerOrderTools(client: UnicommerceClient) {
  registerTool(
    "order_search",
    "Search sale orders with optional filters",
    {
      code: z.string().optional().describe("Order code"),
      channelOrderCode: z.string().optional().describe("Sales channel order code"),
      channel: z.string().optional().describe("Sales channel"),
      status: z.string().optional().describe("Order status"),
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
      return await client.searchOrders(params);
    }
  );

  registerTool(
    "order_get",
    "Get a single sale order by code",
    { code: z.string().describe("Sale order code") },
    async (args) => {
      return await client.getOrder(args.code as string);
    }
  );

  registerTool(
    "order_create",
    "Create a new sale order",
    {
      code: z.string().describe("Order code (unique)"),
      channel: z.string().describe("Sales channel code"),
      channelOrderCode: z.string().describe("Sales channel order ID"),
      customer: z.object({
        name: z.string().describe("Customer name"),
        email: z.string().optional().describe("Customer email"),
        phone: z.string().optional().describe("Customer phone"),
      }).describe("Customer details"),
      billingAddress: z.object({
        line1: z.string(),
        line2: z.string().optional(),
        city: z.string(),
        state: z.string(),
        pincode: z.string(),
        country: z.string().optional(),
      }).describe("Billing address"),
      shippingAddress: z.object({
        line1: z.string(),
        line2: z.string().optional(),
        city: z.string(),
        state: z.string(),
        pincode: z.string(),
        country: z.string().optional(),
      }).describe("Shipping address"),
      orderItems: z.array(
        z.object({
          sku: z.string().describe("SKU code"),
          quantity: z.number().describe("Quantity ordered"),
          sellingPrice: z.number().optional().describe("Unit selling price"),
          taxPercentage: z.number().optional().describe("Tax %"),
        })
      ).describe("Order items"),
      facilityCode: z.string().optional().describe("Fulfillment facility"),
      notes: z.string().optional().describe("Order notes"),
    },
    async (args) => {
      return await client.createOrder(args);
    }
  );

  registerTool(
    "order_hold",
    "Hold a sale order",
    {
      code: z.string().describe("Sale order code"),
      reason: z.string().describe("Hold reason"),
    },
    async (args) => {
      return await client.holdOrder(args.code as string, { reason: args.reason as string });
    }
  );

  registerTool(
    "order_unhold",
    "Unhold a sale order",
    {
      code: z.string().describe("Sale order code"),
      reason: z.string().optional().describe("Unhold reason"),
    },
    async (args) => {
      return await client.unholdOrder(args.code as string, { reason: args.reason as string ?? "" });
    }
  );

  registerTool(
    "order_cancel",
    "Cancel a sale order",
    {
      code: z.string().describe("Sale order code"),
      reason: z.string().describe("Cancellation reason"),
    },
    async (args) => {
      return await client.cancelOrder(args.code as string, { reason: args.reason as string });
    }
  );

  registerTool(
    "order_verify",
    "Verify a sale order (mark as verified for fulfillment)",
    { code: z.string().describe("Sale order code") },
    async (args) => {
      return await client.verifyOrder(args.code as string);
    }
  );

  registerTool(
    "customer_search",
    "Search customers",
    {
      email: z.string().optional().describe("Filter by email"),
      phone: z.string().optional().describe("Filter by phone"),
      name: z.string().optional().describe("Filter by name"),
      page: z.string().optional().describe("Page number"),
      size: z.string().optional().describe("Page size"),
    },
    async (args) => {
      const params: Record<string, string> = {};
      for (const [k, v] of Object.entries(args)) {
        if (v !== undefined) params[k] = String(v);
      }
      return await client.getCustomers(params);
    }
  );

  registerTool(
    "customer_create",
    "Create a new customer record",
    {
      name: z.string().describe("Customer name"),
      email: z.string().optional().describe("Customer email"),
      phone: z.string().optional().describe("Customer phone"),
      gstin: z.string().optional().describe("GSTIN"),
      address: z.object({
        line1: z.string(),
        line2: z.string().optional(),
        city: z.string(),
        state: z.string(),
        pincode: z.string(),
      }).optional().describe("Customer address"),
    },
    async (args) => {
      return await client.createCustomer(args);
    }
  );
}
