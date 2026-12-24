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
      isResponding={chat.isResponding}
      restaurants={dashboard.restaurants}
      dishes={dashboard.dishes}
      selectedRestaurantId={dashboard.selectedRestaurantId}
      cartQuantityByDishId={dashboard.cartQuantityByDishId}
      onSend={(text) => void chat.sendMessage(text)}
      onAddDish={dashboard.handleAddDish}
      onIncrementDish={dashboard.handleIncrementDish}
      onDecrementDish={dashboard.handleDecrementDish}
      onSelectRestaurant={dashboard.handleSelectRestaurant}
    />
  );
}
