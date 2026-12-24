import type { Metadata } from "next";
import { SettingsView } from "@/components/views/settings-view";

export const metadata: Metadata = {
  title: "Settings · Twiggy Genie",
  description: "Your Twiggy Genie profile and food preferences.",
};

export default function SettingsPage() {
  return (
    <div className="h-full overflow-y-auto">
      <SettingsView />
    </div>
  );
}
