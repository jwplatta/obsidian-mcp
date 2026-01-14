import http from "node:http";
import express from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import type { VaultManager } from "./vault-manager.js";
import type { ObsidianClient } from "./client.js";
import { createMcpServer } from "./server.js";

export type HttpServerOptions = {
  host: string;
  port: number;
  path: string;
  enableDnsRebindingProtection: boolean;
  allowedHosts: string[];
  allowedOrigins?: string[];
  authToken?: string;
};

export async function startHttpServer(
  vaultManager: VaultManager,
  obsidianClient: ObsidianClient,
  options: HttpServerOptions,
): Promise<http.Server> {
  const app = createMcpExpressApp(options.authToken);

  app.post(options.path, async (req, res) => {
    const server = createMcpServer(vaultManager, obsidianClient);
    try {
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableDnsRebindingProtection: options.enableDnsRebindingProtection,
        allowedHosts: options.allowedHosts,
        allowedOrigins: options.allowedOrigins,
      });
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
      res.on("close", () => {
        transport.close();
        server.close();
      });
    } catch (error) {
      console.error("Error handling MCP request:", error);
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: "2.0",
          error: { code: -32603, message: "Internal server error" },
          id: null,
        });
      }
    }
  });

  app.get(options.path, async (_req, res) => {
    res.writeHead(405).end(JSON.stringify({
      jsonrpc: "2.0",
      error: { code: -32000, message: "Method not allowed." },
      id: null,
    }));
  });

  app.delete(options.path, async (_req, res) => {
    res.writeHead(405).end(JSON.stringify({
      jsonrpc: "2.0",
      error: { code: -32000, message: "Method not allowed." },
      id: null,
    }));
  });

  const server = await new Promise<http.Server>((resolve, reject) => {
    const listener = app.listen(options.port, options.host, (error?: Error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(listener);
    });
  });

  return server;
}

function createMcpExpressApp(authToken?: string) {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    if (!authToken) {
      next();
      return;
    }

    const authHeader = req.headers.authorization ?? "";
    if (authHeader === `Bearer ${authToken}`) {
      next();
      return;
    }

    res.status(401).json({
      jsonrpc: "2.0",
      error: { code: -32001, message: "Unauthorized" },
      id: null,
    });
  });
  return app;
}
