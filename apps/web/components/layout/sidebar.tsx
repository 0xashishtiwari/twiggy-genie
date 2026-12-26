"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ChevronRight,
  Clock3,
  LogOut,
  Plus,
  Settings2,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import type { Conversation } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PixelStrip } from "@/components/landing/pixel-field";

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

export function BrandMark() {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="Twiggy Genie home">
      <span className="sr-only">Twiggy Genie</span>
      <span className="flex size-9 items-center justify-center rounded-[13px] bg-gradient-to-br from-forest to-accent text-white shadow-[0_4px_14px_rgba(38,53,43,0.35)]">
        <Sparkles className="size-[18px]" aria-hidden />
      </span>
      <div className="leading-tight">
        <p className="font-serif text-[19px] font-semibold italic tracking-tight text-foreground">
          Twiggy Genie
        </p>
        <p className="text-[11px] text-muted-foreground">AI food assistant</p>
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
  ) => (
    <button
      type="button"
      onClick={() => onNavigate(target)}
      className={cn(
        "flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[14px] transition-all duration-200 cursor-pointer",
        view === target && target !== "chat"
          ? "bg-accent-soft font-medium text-accent-dark"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <div className="flex h-full flex-col">
      <div className="px-4 pt-5">
        <BrandMark />
      </div>

      <div className="px-4 pt-6">
        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          onClick={onNewChat}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-forest text-[14px] font-medium text-white shadow-[0_6px_20px_rgba(38,53,43,0.3)] transition hover:bg-accent-dark cursor-pointer"
        >
          <Plus className="size-4" />
          New Chat
        </motion.button>
      </div>

      <nav className="space-y-1 px-4 pt-5" aria-label="Main">
        {navItem("My Orders", <ShoppingBag className="size-[18px]" />, "orders")}
        {navItem("Settings", <Settings2 className="size-[18px]" />, "settings")}
      </nav>

      <div className="mt-6 min-h-0 flex-1 px-4">
        <p className="px-2 pb-2 text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground/80">
          Recent
        </p>
        <ul className="space-y-1 overflow-y-auto pb-2">
          {conversations.length === 0 ? (
            <li className="rounded-2xl bg-muted/60 px-3.5 py-3 text-[13px] leading-relaxed text-muted-foreground">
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
                      "w-full rounded-2xl px-3.5 py-2.5 text-left transition-all duration-200 cursor-pointer",
                      active
                        ? "bg-accent-soft"
                        : "hover:bg-muted",
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          "truncate text-[13.5px]",
                          active ? "font-medium text-accent-dark" : "font-medium text-foreground",
                        )}
                      >
                        {conversation.title}
                      </span>
                      <span className="shrink-0 text-[11px] text-muted-foreground">
                        {conversation.updatedAtLabel}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-[12px] text-muted-foreground">
                      {conversation.preview}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>

      <PixelStrip className="h-12 shrink-0" />

      <div className="p-4 pt-3">
        <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onNavigate("settings")}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-2.5 py-2 text-left transition hover:bg-muted cursor-pointer"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent-dark">
            {initials}
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[14px] font-medium text-foreground">
              {userName}
            </span>
            <span className="block truncate text-[12px] text-muted-foreground">
              {userEmail}
            </span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
        </button>
        <button
          type="button"
          onClick={onLogout}
          aria-label="Log out"
          title="Log out"
          className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-[#b3261e] cursor-pointer"
        >
          <LogOut className="size-[18px]" />
        </button>
        </div>
        <p className="flex items-center gap-1.5 px-2.5 pt-3 text-[11px] text-muted-foreground/70">
          <Clock3 className="size-3" />
          Delivering across Bengaluru
        </p>
      </div>
    </div>
  );
}
