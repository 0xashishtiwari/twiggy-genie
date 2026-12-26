"use client";

import { useDashboard } from "@/components/layout/dashboard-shell";
import { ChatArea } from "./chat-area";

export function ChatView() {
  const dashboard = useDashboard();
  const { chat } = dashboard;

  return (
    <ChatArea
      messages={chat.messages}
      userName={dashboard.userName}
      isLoadingData={dashboard.isLoadingData}
      catalogueError={dashboard.catalogueError}
      onRetryCatalogue={dashboard.retryCatalogue}
      isResponding={chat.isResponding}
      restaurants={dashboard.restaurants}
      dishes={dashboard.dishes}
      selectedRestaurantId={dashboard.selectedRestaurantId}
      cartQuantityByDishId={dashboard.cartQuantityByDishId}
      onSend={(text) => void chat.sendMessage(text)}
      onStop={chat.stopStreaming}
      onAddDish={dashboard.handleAddDish}
      onIncrementDish={dashboard.handleIncrementDish}
      onDecrementDish={dashboard.handleDecrementDish}
      onSelectRestaurant={dashboard.handleSelectRestaurant}
      onApprove={(message, decision) =>
        void chat.approveOrder(message.id, decision)
      }
      onRetryMessage={(message) => void chat.retryMessage(message.id)}
      pendingDishIds={dashboard.pendingDishIds}
    />
  );
}
