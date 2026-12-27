"use client";

import { Order } from "@/types";
import OrderCard from "./orderCard";

interface OrderSectionProps {
  title: string;
  orders: Order[];
  emptyMessage: string;
  accent?: "red" | "neutral";
  onCancel?: (orderId: string) => void;
}

export default function OrderSection({
  title,
  orders,
  emptyMessage,
  accent = "red",
  onCancel,
}: OrderSectionProps) {
  const titleColor = accent === "red" ? "text-red-600" : "text-neutral-500";
  const emptyStyle =
    accent === "red"
      ? "border-red-100 bg-red-50/40 text-neutral-600"
      : "border-neutral-200 text-neutral-500";

  return (
    <section>
      <h2
        className={`mb-4 text-sm font-extrabold uppercase tracking-wider ${titleColor}`}
      >
        {title} ({orders.length})
      </h2>
      {orders.length === 0 ? (
        <p
          className={`rounded-2xl border p-6 text-center text-sm font-medium ${emptyStyle}`}
        >
          {emptyMessage}
        </p>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} onCancel={onCancel} />
          ))}
        </div>
      )}
    </section>
  );
}