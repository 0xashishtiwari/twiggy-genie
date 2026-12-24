import "dotenv/config";
import { prisma } from "./config/database";
import { getEnv } from "./config/env";
import { createApp } from "./app";
import {
  startOrderSimulator,
  stopOrderSimulator,
} from "./modules/orders/order-simulator.service";

const env = getEnv();
const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(
    `[api] Twiggy Genie API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`,
  );
  startOrderSimulator();
});

async function shutdown(signal: string): Promise<void> {
  console.log(`[api] ${signal} received, shutting down`);
  stopOrderSimulator();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
