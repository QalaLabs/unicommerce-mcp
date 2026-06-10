import { z } from "zod";
import { UnicommerceClient } from "../client.js";
import { registerTool } from "./index.js";

export function registerExportTools(client: UnicommerceClient) {
  registerTool(
    "export_create_job",
    "Create an export job for data export",
    {
      type: z.union([
        z.literal("ITEMS"), z.literal("SALE_ORDERS"), z.literal("INVENTORY"),
        z.literal("SHIPPING_PACKAGES"), z.literal("RETURNS"), z.literal("PURCHASE_ORDERS"), z.literal("GRN"),
      ]).describe("Type of data to export"),
      format: z.union([z.literal("CSV"), z.literal("EXCEL")]).optional().describe("Export format"),
      filters: z.record(z.string(), z.unknown()).optional().describe("Export filters"),
    },
    async (args) => {
      return await client.createExportJob(args);
    }
  );

  registerTool(
    "export_get_job_status",
    "Get status of an export job",
    { jobId: z.string().describe("Export job ID") },
    async (args) => {
      return await client.getExportJobStatus(args.jobId as string);
    }
  );

  registerTool(
    "export_get_job_report",
    "Get the report file URL for a completed export job",
    { jobId: z.string().describe("Export job ID") },
    async (args) => {
      return await client.getExportJobReport(args.jobId as string);
    }
  );
}
