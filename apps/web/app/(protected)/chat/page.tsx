import type { Metadata } from "next";
import { ChatView } from "@/components/chat/chat-view";

export const metadata: Metadata = {
  title: "Chat · Twiggy Genie",
  description: "Order food by chatting with Genie.",
};

export default function ChatPage() {
  return <ChatView />;
}
