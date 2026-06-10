import { z } from "zod";
import { UnicommerceClient } from "../client.js";
import { registerTool } from "./index.js";

export function registerFacilityTools(client: UnicommerceClient) {
  registerTool(
    "facility_search",
    "Search facilities/warehouses",
    {
      code: z.string().optional().describe("Filter by facility code"),
      name: z.string().optional().describe("Filter by facility name"),
      type: z.string().optional().describe("Filter by facility type"),
      page: z.string().optional().describe("Page number"),
      size: z.string().optional().describe("Page size"),
    },
    async (args) => {
      const params: Record<string, string> = {};
      for (const [k, v] of Object.entries(args)) {
        if (v !== undefined) params[k] = String(v);
      }
      return await client.searchFacilities(params);
    }
  );

  registerTool(
    "facility_get",
    "Get facility details by code",
    { code: z.string().describe("Facility code") },
    async (args) => {
      return await client.getFacility(args.code as string);
    }
  );
}
