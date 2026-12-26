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
        ordersLoading={app.ordersLoading}
        ordersError={app.ordersError}
        onRetryOrders={app.refetchOrders}
        onReorder={(order) => void dashboard.handleReorder(order)}
        onNewChat={dashboard.handleNewChat}
      />
    </div>
  );
}
