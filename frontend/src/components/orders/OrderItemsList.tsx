"use client";

import { OrderItem } from "@/types";
import { formatRupees } from "@/lib/formatters";

interface OrderItemsListProps {
  items: OrderItem[];
}

export default function OrderItemsList({ items }: OrderItemsListProps) {
  return (
    <ul className="space-y-1.5 rounded-2xl bg-red-50/50 p-3.5 text-sm text-black">
      {items.map((item) => (
        <li
          key={item.dish_id}
          className="flex items-center justify-between gap-2"
        >
          <span>
            <span className="font-bold text-red-600">{item.quantity}x</span>{" "}
            {item.name}
          </span>
          <span className="font-semibold text-neutral-800">
            {formatRupees(item.price * item.quantity)}
          </span>
        </li>
      ))}
    </ul>
  );
}