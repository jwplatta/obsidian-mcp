import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerResources } from "./registerResources.js";
import { registerTools } from "./registerTools.js";
import type { VaultManager } from "./vault-manager.js";
import type { ObsidianClient } from "./client.js";

export function createMcpServer(vaultManager: VaultManager, obsidianClient: ObsidianClient): McpServer {
  const server = new McpServer({
    name: "obsidian-mcp",
    version: "1.0.0",
    capabilities: {
      resources: {},
      tools: {},
    },
  });

  registerResources(server);
  registerTools(server, vaultManager, obsidianClient);

  return server;
}
