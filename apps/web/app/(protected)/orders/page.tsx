"use client";

import { useDashboard } from "@/components/layout/dashboard-shell";
import { useApp } from "@/lib/store/app-context";
import { OrdersView } from "@/components/views/orders-view";

export default function OrdersPage() {
  const app = useApp();
  const dashboard = useDashboard();

  return (
    <div className="h-full overflow-y-auto">
      <OrdersView
        orders={app.orders}
        onReorder={dashboard.handleReorder}
        onNewChat={dashboard.handleNewChat}
      />
    </div>
  );
}
