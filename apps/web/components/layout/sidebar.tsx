"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ChevronRight,
  LogOut,
  MessageCircle,
  Plus,
  Settings2,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import type { Conversation } from "@/lib/types";
import { cn } from "@/lib/utils";

export type DashboardView = "chat" | "orders" | "settings";

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string;
  view: DashboardView;
  userName: string;
  userEmail: string;
  onNewChat: () => void;
  onSelectConversation: (conversation: Conversation) => void;
  onNavigate: (view: DashboardView) => void;
  onLogout: () => void;
}

export function BrandMark({ dark = true }: { dark?: boolean }) {
  return (
    <Link
      href="/"
      className="flex items-center gap-2.5"
      aria-label="Twiggy Genie home"
    >
      <span className="sr-only">Twiggy Genie</span>
      <span className="flex size-10 items-center justify-center rounded-2xl bg-pop text-pop-ink shadow-[0_6px_20px_rgba(183,240,74,0.35)]">
        <Sparkles className="size-5" aria-hidden />
      </span>
      <div className="leading-tight">
        <p
          className={cn(
            "text-[17px] font-extrabold tracking-tight",
            dark ? "text-white" : "text-foreground",
          )}
        >
          Twiggy<span className="text-pop">Genie</span>
        </p>
        <p className={cn("text-[11px]", dark ? "text-white/45" : "text-muted-foreground")}>
          AI food assistant
        </p>
      </div>
    </Link>
  );
}

export function SidebarContent({
  conversations,
  activeConversationId,
  view,
  userName,
  userEmail,
  onNewChat,
  onSelectConversation,
  onNavigate,
  onLogout,
}: SidebarProps) {
  const initials = userName
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const navItem = (
    label: string,
    icon: React.ReactNode,
    target: DashboardView,
  ) => {
    const active = view === target;
    return (
      <button
        type="button"
        onClick={() => onNavigate(target)}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[14px] transition-all duration-200",
          active
            ? "bg-white/[0.08] font-semibold text-white"
            : "text-white/55 hover:bg-white/[0.04] hover:text-white",
        )}
      >
        <span className={cn(active && "text-pop")}>{icon}</span>
        {label}
        {active ? (
          <span className="ml-auto size-1.5 rounded-full bg-pop" aria-hidden />
        ) : null}
      </button>
    );
  };

  return (
    <div className="flex h-full flex-col text-white">
      <div className="px-5 pt-6">
        <BrandMark />
      </div>

      <div className="px-5 pt-7">
        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          onClick={onNewChat}
          className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-pop text-[14px] font-bold text-pop-ink shadow-[0_8px_24px_rgba(183,240,74,0.3)] transition hover:bg-pop-dark active:scale-[0.98]"
        >
          <Plus className="size-4.5" aria-hidden />
          New Chat
        </motion.button>
      </div>

      <nav className="space-y-1 px-4 pt-6" aria-label="Main">
        {navItem("Chat", <MessageCircle className="size-[18px]" aria-hidden />, "chat")}
        {navItem("My Orders", <ShoppingBag className="size-[18px]" aria-hidden />, "orders")}
        {navItem("Settings", <Settings2 className="size-[18px]" aria-hidden />, "settings")}
      </nav>

      <div className="mt-7 min-h-0 flex-1 px-4">
        <p className="px-2 pb-2.5 text-[10.5px] font-bold uppercase tracking-[0.16em] text-white/35">
          Recent chats
        </p>
        <ul className="space-y-1 overflow-y-auto pb-2">
          {conversations.length === 0 ? (
            <li className="rounded-2xl border border-dashed border-white/12 px-3.5 py-4 text-[12.5px] leading-relaxed text-white/40">
              Nothing here yet. Start a chat and your cravings will live here.
            </li>
          ) : (
            conversations.map((conversation) => {
              const active =
                view === "chat" && activeConversationId === conversation.id;
              return (
                <li key={conversation.id}>
                  <button
                    type="button"
                    onClick={() => onSelectConversation(conversation)}
                    className={cn(
                      "w-full cursor-pointer rounded-2xl px-3.5 py-2.5 text-left transition-all duration-200",
                      active
                        ? "bg-pop/[0.12] ring-1 ring-pop/30"
                        : "hover:bg-white/[0.04]",
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          "truncate text-[13.5px]",
                          active
                            ? "font-semibold text-pop"
                            : "font-medium text-white/85",
                        )}
                      >
                        {conversation.title}
                      </span>
                      <span className="shrink-0 text-[11px] text-white/35">
                        {conversation.updatedAtLabel}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-[12px] text-white/40">
                      {conversation.preview}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>

      <div className="border-t border-white/[0.07] p-4">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onNavigate("settings")}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-2xl px-2.5 py-2 text-left transition hover:bg-white/[0.04]"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-pop text-[13px] font-extrabold text-pop-ink">
              {initials}
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[14px] font-semibold text-white">
                {userName}
              </span>
              <span className="block truncate text-[12px] text-white/40">
                {userEmail}
              </span>
            </span>
            <ChevronRight
              className="size-4 shrink-0 text-white/30"
              aria-hidden
            />
          </button>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Log out"
            title="Log out"
            className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/45 transition hover:bg-white/[0.06] hover:text-red-300"
          >
            <LogOut className="size-[18px]" aria-hidden />
          </button>
        </div>
        <p className="flex items-center gap-2 px-2.5 pt-3 text-[11px] text-white/35">
          <span className="relative flex size-2" aria-hidden>
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-pop opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-pop" />
          </span>
          Delivering across Bengaluru
        </p>
      </div>
    </div>
  );
}
