import type { AgentPreview } from "@/lib/api/types";

export interface Restaurant {
  id: string;
  name: string;
  /** Backend catalogue has no restaurant images; optional for future use. */
  image?: string;
  rating: number;
  ratingCount?: number;
  cuisines: string[];
  etaMinutes?: string;
  etaMin?: number;
  etaMax?: number;
  area: string;
  city: string;
  isOpen: boolean;
  priceBand: number;
  description: string;
}

export type VegType = "veg" | "egg" | "nonveg";

export interface Dish {
  id: string;
  restaurantId: string;
  restaurantName?: string;
  name: string;
  /** Backend dishes carry no description text; empty unless provided later. */
  description: string;
  price: number;
  /** Backend catalogue has no dish images; optional for future use. */
  image?: string;
  vegType: VegType;
  isVegetarian: boolean;
  jainFriendly: boolean;
  rating: number;
  calories?: number;
  spiceLevel?: "Mild" | "Medium" | "Hot";
  spiceLevelValue: number;
  allergens: string[];
  tags: string[];
  isPopular?: boolean;
  prepMinutes: number;
  /** False when the dish's restaurant is currently unavailable. */
  available?: boolean;
}

export interface CartItem {
  dishId: string;
  quantity: number;
}

export interface OrderLine {
  dishId: string;
  name: string;
  price: number;
  quantity: number;
  itemTotal: number;
  image?: string;
}

export interface Order {
  id: string;
  restaurantId: string;
  restaurantName: string;
  items: OrderLine[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  /** Display-formatted creation time. */
  placedAt: string;
  createdAt?: string;
  /** Backend lifecycle status: PLACED | ACCEPTED | PREPARING | OUT_FOR_DELIVERY | DELIVERED | CANCELLED. */
  status: string;
  address: string;
  estimatedDeliveryAt?: string | null;
  cancellationReason?: string | null;
}

export interface ToolStep {
  id: string;
  label: string;
  status: "pending" | "active" | "done" | "error";
  /** Backend-reported tool duration (tool_result events). */
  durationMs?: number;
  /** One-line outcome from backend facts, e.g. "6 items · ₹640". */
  detail?: string;
}

export type MessageRole = "user" | "assistant";

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  restaurants?: Restaurant[];
  dishes?: Dish[];
  toolSteps?: ToolStep[];
  suggestions?: string[];
  isStreaming?: boolean;
  /** Backend checkout preview awaiting explicit approval. */
  preview?: AgentPreview | null;
  approvalState?: "awaiting" | "placed" | "rejected" | "failed";
  isApproving?: boolean;
  errorMessage?: string;
  createdAt: number;
}

export interface Conversation {
  id: string;
  /** Backend LangGraph thread id once the server has created the thread. */
  backendThreadId?: string;
  title: string;
  preview: string;
  updatedAtLabel: string;
  messages: ChatMessage[];
}

export interface UserProfile {
  name: string;
  email: string;
  phone: string;
  address: string;
  vegOnly: boolean;
  spicePreference: "Mild" | "Medium" | "Hot";
  notifications: boolean;
}
