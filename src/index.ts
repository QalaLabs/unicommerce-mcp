#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { loadConfig } from "./config.js";
import { UnicommerceClient } from "./client.js";
import { registerProductTools } from "./tools/product.js";
import { registerInventoryTools } from "./tools/inventory.js";
import { registerOrderTools } from "./tools/order.js";
import { registerFulfillmentTools } from "./tools/fulfillment.js";
import { registerReturnsTools } from "./tools/returns.js";
import { registerInboundTools } from "./tools/inbound.js";
import { registerFacilityTools } from "./tools/facility.js";
import { registerExportTools } from "./tools/export.js";
import { getToolDefinitions, executeTool } from "./tools/index.js";

async function main() {
  const config = loadConfig();
  const client = new UnicommerceClient(config);

  registerProductTools(client);
  registerInventoryTools(client);
  registerOrderTools(client);
  registerFulfillmentTools(client);
  registerReturnsTools(client);
  registerInboundTools(client);
  registerFacilityTools(client);
  registerExportTools(client);

  const server = new Server(
    { name: "unicommerce-mcp", version: "1.0.0" },
    { capabilities: { tools: {} } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: getToolDefinitions(),
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    try {
      const result = await executeTool(name as string, (args ?? {}) as Record<string, unknown>);
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    } catch (error) {
      return {
        isError: true,
        content: [{
          type: "text",
          text: error instanceof Error ? error.message : String(error),
        }],
      };
    }
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
