export interface ToolCallTrace {
  id: string;
  name: string;
  status: "running" | "done" | "blocked";
  summary?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolCalls?: ToolCallTrace[];
}

export interface CartItem {
  dish_id: string;
  name: string;
  restaurant_name: string;
  price: number;
  quantity: number;
  veg_type: "veg" | "egg" | "nonveg";
}
export type OrderStatus =
  | "PLACED"
  | "ACCEPTED"
  | "PREPARING"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED";

export interface OrderItem {
  dish_id: string;
  name: string;
  price: number;
  quantity: number;
}
export interface GroupCartItem {
  id: string;
  participant_name: string;
  dish_id: string;
  dish_name: string;
  price: number;
  quantity: number;
}

export interface GroupOrderSession {
  share_code: string;
  restaurant_id: string;
  restaurant_name: string;
  items: GroupCartItem[];
}
export interface Order {
  id: string;
  restaurant_name: string;
  status: OrderStatus;
  items: OrderItem[];
  total_amount: number;
  eta_minutes: number;
  delivery_address: string;
  created_at: string;
}