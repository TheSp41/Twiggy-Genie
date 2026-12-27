"use client";

import { Order } from "@/types";
import { formatRupees } from "@/lib/formatters";
import { MapPin } from "lucide-react";
import OrderStatusStepper from "./OrderStatusStepper";
import OrderItemsList from "./OrderItemsList";

interface OrderCardProps {
  order: Order;
  onCancel?: (orderId: string) => void;
}

export default function OrderCard({ order, onCancel }: OrderCardProps) {
  const canCancel = ["PLACED", "ACCEPTED", "PREPARING"].includes(order.status);

  return (
    <div className="rounded-3xl border border-red-100 bg-white p-5 shadow-sm transition hover:border-red-200 hover:shadow-md sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-red-50 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-extrabold text-red-600">
              {order.restaurant_name}
            </h2>
            <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-bold text-red-700">
              #{order.id}
            </span>
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-neutral-600">
            <MapPin className="h-3.5 w-3.5 text-red-500" />
            {order.delivery_address}
          </p>
        </div>

        <div className="text-right">
          <p className="text-lg font-black text-black">
            {formatRupees(order.total_amount)}
          </p>
          <p className="text-xs text-neutral-500">
            {new Date(order.created_at).toLocaleString("en-IN", {
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        </div>
      </div>

      <div className="my-5">
        <OrderStatusStepper
          status={order.status}
          etaMinutes={order.eta_minutes}
        />
      </div>

      <OrderItemsList items={order.items} />

      {canCancel && onCancel && (
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={() => onCancel(order.id)}
            className="rounded-full border border-red-200 bg-white px-4 py-1.5 text-xs font-bold text-red-600 transition hover:bg-red-50"
          >
            Cancel Order
          </button>
        </div>
      )}
    </div>
  );
}