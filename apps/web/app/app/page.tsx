import type { Metadata } from "next";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export const metadata: Metadata = {
  title: "Your table · Twiggy Genie",
  description:
    "Chat with Genie, build your cart and preview your order. Nothing is placed until you confirm it yourself.",
};

export default function AppPage() {
  return <DashboardShell />;
}
