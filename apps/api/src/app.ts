import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import { getEnv } from "./config/env";
import {
  errorHandler,
  notFoundHandler,
} from "./middleware/error.middleware";
import { createMcpRouter } from "./modules/mcp/mcp.transport";
import { apiRoutes } from "./routes";

function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const startedAt = Date.now();
  res.on("finish", () => {
    // Method, path, status and duration only. Bodies, cookies and
    // authorization headers are never logged.
    console.log(
      `[api] ${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - startedAt}ms`,
    );
  });
  next();
}

export function createApp() {
  const env = getEnv();
  const app = express();

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(
    cors({
      origin: env.WEB_URL,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "16kb" }));
  app.use(requestLogger);

  app.get("/health", (_req: Request, res: Response) => {
    res.status(200).json({
      success: true,
      message: "Twiggy Genie API is running",
    });
  });

  app.use("/api", apiRoutes);
  // MCP Streamable HTTP endpoint (POST/GET/DELETE /mcp). Mounted
  // outside /api per the MCP contract; authentication is enforced by
  // the MCP router itself.
  app.use("/mcp", createMcpRouter());
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export default createApp;
