import type { OrderStatus } from "@prisma/client";
import { prisma } from "../../config/database";
import { withDbRetry } from "../../utils/db-retry";
import * as orderRepository from "./order.repository";

/**
 * Deterministic order lifecycle simulator for demos and evaluation.
 * Each stage advances after a fixed delay measured from when the
 * order entered its current status (its updatedAt). Delays are short
 * so the full flow is visible in about four minutes locally.
 */
export const TRANSITION_DELAYS_MS: Partial<Record<OrderStatus, number>> = {
  PLACED: 20_000,
  ACCEPTED: 40_000,
  PREPARING: 60_000,
  OUT_FOR_DELIVERY: 90_000,
};

export const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  PLACED: "ACCEPTED",
  ACCEPTED: "PREPARING",
  PREPARING: "OUT_FOR_DELIVERY",
  OUT_FOR_DELIVERY: "DELIVERED",
};

const TICK_INTERVAL_MS = 5_000;
const BATCH_SIZE = 50;

let timer: ReturnType<typeof setInterval> | null = null;
let ticking = false;

/**
 * Attempts one guarded transition for a single order. The updateMany
 * guard on the expected status makes this idempotent and safe under
 * concurrent ticks: only the first caller moves the order, and only
 * that caller writes the history row (same transaction).
 */
export async function advanceOrder(
  orderId: string,
  expectedStatus: OrderStatus,
  nextStatus: OrderStatus,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const moved = await orderRepository.transitionOrderStatus(
      tx,
      orderId,
      expectedStatus,
      nextStatus,
    );
    if (!moved) return false;
    await orderRepository.createStatusHistory(
      tx,
      orderId,
      expectedStatus,
      nextStatus,
    );
    return true;
  });
}

/**
 * One simulator pass: loads the oldest active orders and advances
 * those whose stage delay has elapsed. Terminal orders (DELIVERED,
 * CANCELLED) are never selected, so they can never progress further.
 */
export async function runSimulatorTick(
  now: Date = new Date(),
): Promise<{ advanced: number }> {
  const candidates = await withDbRetry(() =>
    orderRepository.findProgressableOrders(BATCH_SIZE),
  );

  let advanced = 0;
  for (const order of candidates) {
    const delay = TRANSITION_DELAYS_MS[order.status];
    const next = NEXT_STATUS[order.status];
    if (delay === undefined || !next) continue;
    if (now.getTime() - order.updatedAt.getTime() < delay) continue;

    const moved = await advanceOrder(order.id, order.status, next);
    if (moved) advanced += 1;
  }
  return { advanced };
}

export function startOrderSimulator(): void {
  if (timer) return;
  timer = setInterval(() => {
    if (ticking) return;
    ticking = true;
    runSimulatorTick()
      .then(({ advanced }) => {
        if (advanced > 0) {
          console.log(`[simulator] advanced ${advanced} order(s)`);
        }
      })
      .catch((error: unknown) => {
        console.error("[simulator] tick failed", error);
      })
      .finally(() => {
        ticking = false;
      });
  }, TICK_INTERVAL_MS);
  timer.unref?.();
}

export function stopOrderSimulator(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
