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
} from "lucide-react";
import type { Conversation } from "@/lib/types";
import { cn } from "@/lib/utils";
import { GenieLogo } from "@/components/ui/genie-logo";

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
      <span className="flex size-10 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lift">
        <GenieLogo className="size-5" />
      </span>
      <div className="leading-tight">
        <p className="font-serif text-[19px] font-semibold tracking-tight text-foreground">
          Twiggy<span className="italic text-primary">Genie</span>
        </p>
        <p
          className={cn(
            "text-[11px] text-foreground-muted",
            dark ? "text-foreground-muted" : "text-foreground-muted",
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
          "relative flex w-full cursor-pointer items-center gap-3 rounded-full px-3.5 py-2.5 text-[14px] transition-all duration-200",
          active
            ? "bg-primary font-semibold text-primary-foreground shadow-xs"
            : "text-muted-foreground hover:bg-surface hover:text-foreground",
        )}
      >
        <span>{icon}</span>
        {label}
        {active ? (
          <span
            className="ml-auto size-1.5 rounded-full bg-surface"
            aria-hidden
          />
        ) : null}
      </button>
    );
  };

  return (
    <div className="flex h-full flex-col bg-subtle bg-gradient-to-b from-surface via-subtle to-muted/40 text-foreground">
      <div className="px-5 pt-6">
        <BrandMark />
      </div>

      <div className="px-5 pt-7">
        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          onClick={onNewChat}
          className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-primary text-[14px] font-bold text-primary-foreground shadow-xs transition hover:bg-primary-hover active:scale-[0.98]"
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
            className="group w-full cursor-pointer rounded-2xl border border-border/80 bg-muted/70 p-3.5 text-left transition hover:border-primary/40 hover:bg-muted active:scale-[0.99]"
          >
            <span className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <GenieLogo className="size-3.5" />
              </span>
              <span className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-primary">
                Your usual
              </span>
              <ArrowUpRight
                className="ml-auto size-4 text-primary opacity-0 transition group-hover:opacity-100"
                aria-hidden
              />
            </span>
            <span className="block truncate pt-2 text-[13px] font-bold text-foreground">
              {usual.itemsLabel}
            </span>
            <span className="block truncate text-[11.5px] text-foreground-muted">
              from {usual.restaurantName}. Tap to add it.
            </span>
          </button>
        </div>
      ) : null}

      <div className="mt-7 min-h-0 flex-1 px-4">
        <p className="px-2 pb-2.5 text-[10.5px] font-bold uppercase tracking-[0.16em] text-foreground-muted">
          Recent chats
        </p>
        <ul className="space-y-1 overflow-y-auto pb-2">
          {conversations.length === 0 ? (
            <li className="rounded-2xl border border-dashed border-border bg-surface px-3.5 py-4 text-[12.5px] leading-relaxed text-foreground-muted">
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
                        ? "bg-surface shadow-xs ring-1 ring-border"
                        : "hover:bg-muted",
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          "truncate text-[13.5px]",
                          active
                            ? "font-semibold text-primary"
                            : "font-medium text-foreground-secondary",
                        )}
                      >
                        {conversation.title}
                      </span>
                      <span className="shrink-0 text-[11px] text-foreground-muted">
                        {conversation.updatedAtLabel}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-[12px] text-foreground-muted">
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
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-[13px] font-extrabold text-primary-foreground">
              {initials}
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[14px] font-semibold text-foreground">
                {userName}
              </span>
              <span className="block truncate text-[12px] text-foreground-muted">
                {userEmail}
              </span>
            </span>
            <ChevronRight
              className="size-4 shrink-0 text-foreground-muted"
              aria-hidden
            />
          </button>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Log out"
            title="Log out"
            className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-foreground-muted transition hover:bg-muted hover:text-destructive"
          >
            <LogOut className="size-[18px]" aria-hidden />
          </button>
        </div>
        <p className="flex items-center gap-2 px-2.5 pt-3 text-[11px] text-foreground-muted">
          <span className="relative flex size-2" aria-hidden>
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-primary" />
          </span>
          Delivering across Bengaluru
        </p>
      </div>
    </div>
  );
}
