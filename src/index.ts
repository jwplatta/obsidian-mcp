import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { VaultManager } from "./vault-manager.js";
import { ObsidianClient } from "./client.js";
import { createMcpServer } from "./server.js";
import { startHttpServer } from "./http-server.js";

const vaultManager = new VaultManager();
const obsidianClient = new ObsidianClient(vaultManager);

async function main() {
  try {
    await vaultManager.initialize();

    const options = parseOptions(process.argv.slice(2));

    if (options.transport === "http") {
      const allowedHosts = options.httpAllowedHosts ?? buildAllowedHosts(options.httpHost, options.httpPort);

      const httpServer = await startHttpServer(vaultManager, obsidianClient, {
        host: options.httpHost,
        port: options.httpPort,
        path: options.httpPath,
        enableDnsRebindingProtection: true,
        allowedHosts,
        allowedOrigins: undefined,
        authToken: options.httpAuthToken,
      });

      console.error(`Obsidian MCP Server running on HTTP at http://${options.httpHost}:${options.httpPort}${options.httpPath}`);
      httpServer.on("close", () => {
        console.error("HTTP server closed");
      });
    } else {
      const server = createMcpServer(vaultManager, obsidianClient);
      const transport = new StdioServerTransport();
      await server.connect(transport);
      console.error("Obsidian MCP Server running on stdio");
    }

    console.error(`Vault configuration: ${vaultManager.configPath}`);

    const vaults = await vaultManager.listVaults();
    if (vaults.length > 0) {
      console.error(`Configured vaults: ${vaults.map(v => v.name).join(", ")}`);
      const activeVault = await vaultManager.getActiveVault();
      if (activeVault) {
        console.error(`Active vault: ${activeVault.name}`);
      }
    } else {
      console.error("No vaults configured. Use add_vault tool to add vault configurations.");
    }
  } catch (error) {
    console.error("Error during server initialization:", error);
    throw error;
  }
}

main().catch((error) => {
  console.error("Fatal error in main():", error);
  process.exit(1);
});

type TransportMode = "stdio" | "http";

type RuntimeOptions = {
  transport: TransportMode;
  httpHost: string;
  httpPort: number;
  httpPath: string;
  httpAuthToken?: string;
  httpAllowedHosts?: string[];
};

function parseOptions(args: string[]): RuntimeOptions {
  const transport = (getArgValue(args, "--transport") ?? process.env.MCP_TRANSPORT ?? "stdio") as TransportMode;
  const httpHost = getArgValue(args, "--http-host") ?? process.env.MCP_HTTP_HOST ?? "127.0.0.1";
  const httpPort = Number(getArgValue(args, "--http-port") ?? process.env.MCP_HTTP_PORT ?? "27124");
  const httpPath = getArgValue(args, "--http-path") ?? process.env.MCP_HTTP_PATH ?? "/mcp";
  const httpAuthToken = getArgValue(args, "--http-auth-token") ?? process.env.MCP_HTTP_AUTH_TOKEN;
  const httpAllowedHosts = parseListOption(getArgValue(args, "--http-allowed-hosts") ?? process.env.MCP_HTTP_ALLOWED_HOSTS);

  return {
    transport: transport === "http" ? "http" : "stdio",
    httpHost,
    httpPort: Number.isFinite(httpPort) ? httpPort : 27124,
    httpPath: httpPath.startsWith("/") ? httpPath : `/${httpPath}`,
    httpAuthToken,
    httpAllowedHosts,
  };
}

function getArgValue(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  if (index === -1) {
    return undefined;
  }
  const next = args[index + 1];
  if (!next || next.startsWith("--")) {
    return undefined;
  }
  return next;
}

function buildAllowedHosts(host: string, port: number): string[] {
  const entries = new Set<string>([host, `${host}:${port}`]);
  if (host === "127.0.0.1") {
    entries.add("localhost");
    entries.add(`localhost:${port}`);
  }
  if (host === "localhost") {
    entries.add("127.0.0.1");
    entries.add(`127.0.0.1:${port}`);
  }
  return [...entries];
}

function parseListOption(value?: string): string[] | undefined {
  if (!value) {
    return undefined;
  }
  const entries = value.split(",").map(item => item.trim()).filter(Boolean);
  return entries.length > 0 ? entries : undefined;
}
