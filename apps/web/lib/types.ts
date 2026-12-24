export interface Restaurant {
  id: string;
  name: string;
  image: string;
  rating: number;
  ratingCount: number;
  cuisines: string[];
  etaMinutes: string;
  etaMin: number;
  etaMax: number;
  area: string;
  isOpen: boolean;
  deliveryFee: number;
  costForTwo: number;
  description: string;
}

export interface Dish {
  id: string;
  restaurantId: string;
  name: string;
  description: string;
  price: number;
  image: string;
  isVegetarian: boolean;
  rating: number;
  calories?: number;
  spiceLevel?: "Mild" | "Medium" | "Hot";
  allergens: string[];
  tags: string[];
  isPopular?: boolean;
  prepMinutes: number;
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
  image: string;
}

export interface Order {
  id: string;
  restaurantId: string;
  restaurantName: string;
  items: OrderLine[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  placedAt: string;
  status: "Delivered" | "Preparing" | "Confirmed";
  address: string;
}

export interface ToolStep {
  id: string;
  label: string;
  status: "pending" | "active" | "done";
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
  createdAt: number;
}

export interface Conversation {
  id: string;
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

export type CartAction =
  | { type: "add"; dishId: string; quantity: number }
  | { type: "remove"; dishId: string }
  | { type: "setQuantity"; dishId: string; quantity: number }
  | { type: "clear" }
  | { type: "selectRestaurant"; restaurantId: string; clearCart: boolean };

export interface EngineContext {
  dishes: Dish[];
  restaurants: Restaurant[];
  cartItems: CartItem[];
  selectedRestaurantId: string | null;
  lastDishIds: string[];
  lastAddedDishId: string | null;
  vegOnly: boolean;
}

export interface EngineResult {
  reply: string;
  toolSteps: string[];
  restaurantIds: string[];
  dishIds: string[];
  cartActions: CartAction[];
  openPreview?: boolean;
  suggestions?: string[];
}
