"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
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
  /** Preference-memory shortcut distilled from past orders. */
  usual?: { restaurantName: string; itemsLabel: string } | null;
  onUsual?: () => void;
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
      <span className="flex size-10 items-center justify-center rounded-2xl bg-forest text-white shadow-[0_6px_20px_rgba(47,74,58,0.35)]">
        <Sparkles className="size-5" aria-hidden />
      </span>
      <div className="leading-tight">
        <p
          className={cn(
            "text-[17px] font-extrabold tracking-tight",
            "text-foreground",
          )}
        >
          Twiggy<span className="text-accent">Genie</span>
        </p>
        <p
          className={cn(
            "text-[11px]",
            dark ? "text-muted-foreground" : "text-muted-foreground",
          )}
        >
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
  usual,
  onUsual,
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
            ? "bg-muted font-semibold text-foreground"
            : "text-muted-foreground hover:bg-muted hover:text-foreground",
        )}
      >
        <span className={cn(active && "text-accent")}>{icon}</span>
        {label}
        {active ? (
          <span
            className="ml-auto size-1.5 rounded-full bg-forest"
            aria-hidden
          />
        ) : null}
      </button>
    );
  };

  return (
    <div className="flex h-full flex-col text-foreground">
      <div className="px-5 pt-6">
        <BrandMark />
      </div>

      <div className="px-5 pt-7">
        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          onClick={onNewChat}
          className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-forest text-[14px] font-bold text-white shadow-[0_8px_24px_rgba(47,74,58,0.3)] transition hover:bg-accent-dark active:scale-[0.98]"
        >
          <Plus className="size-4.5" aria-hidden />
          New Chat
        </motion.button>
      </div>

      <nav className="space-y-1 px-4 pt-6" aria-label="Main">
        {navItem(
          "Chat",
          <MessageCircle className="size-[18px]" aria-hidden />,
          "chat",
        )}
        {navItem(
          "My Orders",
          <ShoppingBag className="size-[18px]" aria-hidden />,
          "orders",
        )}
        {navItem(
          "Settings",
          <Settings2 className="size-[18px]" aria-hidden />,
          "settings",
        )}
      </nav>

      {usual && onUsual ? (
        <div className="px-4 pt-5">
          <button
            type="button"
            onClick={onUsual}
            className="group w-full cursor-pointer rounded-3xl border border-accent/25 bg-accent-soft/60 p-3.5 text-left transition hover:border-accent/50 hover:bg-accent-soft/80 active:scale-[0.99]"
          >
            <span className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-lg bg-forest text-white">
                <Sparkles className="size-3.5" aria-hidden />
              </span>
              <span className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-accent">
                Your usual
              </span>
              <ArrowUpRight
                className="ml-auto size-4 text-accent opacity-0 transition group-hover:opacity-100"
                aria-hidden
              />
            </span>
            <span className="block truncate pt-2 text-[13px] font-bold text-foreground">
              {usual.itemsLabel}
            </span>
            <span className="block truncate text-[11.5px] text-muted-foreground">
              from {usual.restaurantName} — tap to add it
            </span>
          </button>
        </div>
      ) : null}

      <div className="mt-7 min-h-0 flex-1 px-4">
        <p className="px-2 pb-2.5 text-[10.5px] font-bold uppercase tracking-[0.16em] text-muted-foreground/80">
          Recent chats
        </p>
        <ul className="space-y-1 overflow-y-auto pb-2">
          {conversations.length === 0 ? (
            <li className="rounded-2xl border border-dashed border-border px-3.5 py-4 text-[12.5px] leading-relaxed text-muted-foreground">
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
                        ? "bg-accent-soft/70 ring-1 ring-accent/30"
                        : "hover:bg-muted",
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          "truncate text-[13.5px]",
                          active
                            ? "font-semibold text-accent"
                            : "font-medium text-foreground/90",
                        )}
                      >
                        {conversation.title}
                      </span>
                      <span className="shrink-0 text-[11px] text-muted-foreground/80">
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

      <div className="border-t border-border p-4">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onNavigate("settings")}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-2xl px-2.5 py-2 text-left transition hover:bg-muted"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-forest text-[13px] font-extrabold text-white">
              {initials}
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[14px] font-semibold text-foreground">
                {userName}
              </span>
              <span className="block truncate text-[12px] text-muted-foreground">
                {userEmail}
              </span>
            </span>
            <ChevronRight
              className="size-4 shrink-0 text-muted-foreground/70"
              aria-hidden
            />
          </button>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Log out"
            title="Log out"
            className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-[#b3261e]"
          >
            <LogOut className="size-[18px]" aria-hidden />
          </button>
        </div>
        <p className="flex items-center gap-2 px-2.5 pt-3 text-[11px] text-muted-foreground/80">
          <span className="relative flex size-2" aria-hidden>
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-forest opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-forest" />
          </span>
          Delivering across Bengaluru
        </p>
      </div>
    </div>
  );
}
