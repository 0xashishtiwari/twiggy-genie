import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { authenticate } from "../../../middleware/auth.middleware";
import { validateBody } from "../../../middleware/validate.middleware";
import { asyncHandler } from "../../../utils/async-handler";
import { requireAccessToken } from "../agent.auth";
import { getAgentService } from "../agent.module";
import type { AgentEvent, AgentService } from "../agent.service";

export const chatRequestSchema = z
  .object({
    message: z.string().trim().min(1, "Message is required").max(4000),
    threadId: z.string().trim().min(1).max(128).optional(),
  })
  .strict();

export const approveRequestSchema = z
  .object({
    threadId: z.string().trim().min(1, "Thread ID is required").max(128),
    approved: z.boolean(),
    highValueConfirmed: z.boolean().optional(),
    expectedTotal: z.number().int().min(0).optional(),
  })
  .strict();

type ChatBody = z.infer<typeof chatRequestSchema>;
type ApproveBody = z.infer<typeof approveRequestSchema>;

function sendEvent(res: Response, event: AgentEvent): void {
  if (res.writableEnded) return;
  res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
}

/**
 * Agent HTTP routes. Chat is SSE: ownership/expiry pre-checks happen
 * before headers are sent (so they return normal JSON errors);
 * once streaming starts, failures arrive as `error` events.
 * Approval is a plain JSON call that resumes the paused graph.
 */
export function createAgentRouter(
  getService: () => Promise<AgentService>,
): Router {
  const router = Router();
  router.use(authenticate);

  router.post(
    "/chat",
    validateBody(chatRequestSchema),
    asyncHandler(async (req: Request, res: Response) => {
      const userId = req.user!.id;
      const token = requireAccessToken(req);
      const body = req.body as ChatBody;
      const service = await getService();

      let threadId = body.threadId;
      let knownState: Awaited<
        ReturnType<AgentService["assertThreadReadyForChat"]>
      > | null = null;
      if (threadId !== undefined) {
        knownState = await service.assertThreadReadyForChat(threadId, userId);
      } else {
        const conversation = await service.createThread(userId, body.message);
        threadId = conversation.id;
      }

      res.status(200);
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders?.();

      const abort = new AbortController();
      req.on("close", () => abort.abort());

      sendEvent(res, { type: "message_start", threadId });
      try {
        await service.chat({
          userId,
          token,
          threadId,
          message: body.message,
          signal: abort.signal,
          ...(knownState !== null ? { knownState } : {}),
          emit: (event) => sendEvent(res, event),
        });
      } catch {
        sendEvent(res, {
          type: "error",
          message: "Something went wrong while handling your request.",
        });
      } finally {
        if (!res.writableEnded) res.end();
      }
    }),
  );

  router.post(
    "/approve",
    validateBody(approveRequestSchema),
    asyncHandler(async (req: Request, res: Response) => {
      const userId = req.user!.id;
      const token = requireAccessToken(req);
      const body = req.body as ApproveBody;
      const service = await getService();
      const result = await service.approve({
        userId,
        token,
        threadId: body.threadId,
        approved: body.approved,
        highValueConfirmed: body.highValueConfirmed,
        expectedTotal: body.expectedTotal,
      });
      res.status(200).json({ success: true, data: result });
    }),
  );

  return router;
}

export const agentRoutes: Router = createAgentRouter(getAgentService);
