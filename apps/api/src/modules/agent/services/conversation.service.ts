import { prisma } from "../../../config/database";
import { ApiError } from "../../../utils/api-error";

/**
 * Conversation registry backed by the Prisma Conversation model
 * (metadata only; message history lives in LangGraph checkpoints).
 * The conversation id is the LangGraph thread_id. Ownership is
 * always checked here from the authenticated user — a thread that
 * belongs to someone else is indistinguishable from a missing one.
 */
export interface ConversationFacts {
  id: string;
  userId: string;
  title: string;
}

export async function createConversation(
  userId: string,
  firstMessage: string,
): Promise<ConversationFacts> {
  const row = await prisma.conversation.create({
    data: {
      userId,
      title: firstMessage.trim().slice(0, 80) || "New conversation",
    },
  });
  return { id: row.id, userId: row.userId, title: row.title };
}

export async function getOwnedConversation(
  threadId: string,
  userId: string,
): Promise<ConversationFacts> {
  const row = await prisma.conversation.findUnique({
    where: { id: threadId },
  });
  if (!row || row.userId !== userId) {
    throw ApiError.notFound("Conversation not found");
  }
  return { id: row.id, userId: row.userId, title: row.title };
}

export async function touchConversation(threadId: string): Promise<void> {
  await prisma.conversation
    .update({ where: { id: threadId }, data: {} })
    .catch(() => undefined);
}
