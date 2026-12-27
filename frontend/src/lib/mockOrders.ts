import { Order } from "@/types";

export const MOCK_ORDERS: Order[] = [
  {
    id: "ORD-1042",
    restaurant_name: "Chaat Hub 1",
    status: "PREPARING",
    items: [
      { dish_id: "D0001", name: "Mysore Masala Dosa", price: 343, quantity: 1 },
      { dish_id: "D0006", name: "Medu Vada", price: 343, quantity: 1 },
    ],
    total_amount: 686,
    eta_minutes: 22,
    delivery_address: "Indiranagar 100ft Road, Bengaluru",
    created_at: new Date().toISOString(),
  },
  {
    id: "ORD-1039",
    restaurant_name: "Royal Point 3",
    status: "DELIVERED",
    items: [
      { dish_id: "D0053", name: "Chilli Paneer", price: 184, quantity: 2 },
    ],
    total_amount: 368,
    eta_minutes: 28,
    delivery_address: "Indiranagar 100ft Road, Bengaluru",
    created_at: new Date(Date.now() - 86_400_000).toISOString(),
  },
];