import { z } from "zod";
import { UnicommerceClient } from "../client.js";

interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, z.ZodType>;
  handler: (args: Record<string, unknown>) => Promise<unknown>;
}

const toolRegistry: ToolDefinition[] = [];

export function registerTool(
  name: string,
  description: string,
  inputSchema: Record<string, z.ZodType>,
  handler: (args: Record<string, unknown>) => Promise<unknown>
) {
  toolRegistry.push({ name, description, inputSchema, handler });
}

function getDef(schema: z.ZodType): Record<string, unknown> {
  return schema._def as unknown as Record<string, unknown>;
}

function getZodType(schema: z.ZodType): string {
  const def = getDef(schema);
  if (def.type === "string") return "string";
  if (def.type === "number") return "number";
  if (def.type === "boolean") return "boolean";
  if (def.type === "array") return "array";
  if (def.type === "object") return "object";
  if (def.type === "optional") {
    return getZodType(def.innerType as z.ZodType);
  }
  return "string";
}

function getJsonSchema(schema: z.ZodType, description?: string): Record<string, unknown> {
  const def = getDef(schema);
  const desc = description ?? (schema as unknown as { description?: string }).description;

  if (def.type === "optional") {
    return getJsonSchema(def.innerType as z.ZodType, desc);
  }

  const base: Record<string, unknown> = {};
  if (desc) base.description = desc;

  if (def.type === "array") {
    return { ...base, type: "array", items: { type: "object" } };
  }
  if (def.type === "object") {
    return { ...base, type: "object" };
  }

  return { ...base, type: getZodType(schema) };
}

export function getToolDefinitions() {
  return toolRegistry.map((t) => ({
    name: t.name,
    description: t.description,
    inputSchema: {
      type: "object",
      properties: Object.fromEntries(
        Object.entries(t.inputSchema).map(([key, schema]) => [
          key,
          getJsonSchema(schema),
        ])
      ),
      required: Object.entries(t.inputSchema)
        .filter(([_, schema]) => {
          const def = getDef(schema);
          return !(schema.isOptional?.() ?? def.type === "optional");
        })
        .map(([key]) => key),
    },
  }));
}

export async function executeTool(name: string, args: Record<string, unknown>): Promise<unknown> {
  const tool = toolRegistry.find((t) => t.name === name);
  if (!tool) throw new Error(`Unknown tool: ${name}`);

  const parsed: Record<string, unknown> = {};
  for (const [key, schema] of Object.entries(tool.inputSchema)) {
    if (args[key] !== undefined) {
      parsed[key] = schema.parse(args[key]);
    }
  }

  return tool.handler(parsed);
}
