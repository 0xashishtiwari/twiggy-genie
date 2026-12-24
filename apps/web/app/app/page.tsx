import { redirect } from "next/navigation";

/** Legacy entry point. The app now lives on the protected routes. */
export default function LegacyAppPage() {
  redirect("/chat");
}
