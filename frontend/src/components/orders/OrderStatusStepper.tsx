"use client";

import { OrderStatus } from "@/types";
import { Clock, CheckCircle2, XCircle } from "lucide-react";

const LIFECYCLE_STEPS: { key: OrderStatus; label: string }[] = [
  { key: "PLACED", label: "Placed" },
  { key: "ACCEPTED", label: "Accepted" },
  { key: "PREPARING", label: "Preparing" },
  { key: "OUT_FOR_DELIVERY", label: "On the way" },
  { key: "DELIVERED", label: "Delivered" },
];

interface OrderStatusStepperProps {
  status: OrderStatus;
  etaMinutes: number;
}

export default function OrderStatusStepper({
  status,
  etaMinutes,
}: OrderStatusStepperProps) {
  if (status === "CANCELLED") {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-full bg-neutral-100 px-3 py-1 text-xs font-bold text-neutral-700">
        <XCircle className="h-4 w-4 text-neutral-500" />
        Order Cancelled
      </div>
    );
  }

  const isActive = status !== "DELIVERED";
  const currentIndex = LIFECYCLE_STEPS.findIndex((s) => s.key === status);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-red-600">
          {status === "DELIVERED" ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <Clock className="h-4 w-4" />
          )}
          {status.replaceAll("_", " ")}
        </span>
        {isActive && (
          <span className="text-xs font-semibold text-neutral-600">
            ETA: ~{etaMinutes} mins
          </span>
        )}
      </div>

      <div className="grid grid-cols-5 gap-1.5">
        {LIFECYCLE_STEPS.map((step, idx) => {
          const completed = idx <= currentIndex;
          return (
            <div key={step.key} className="flex flex-col gap-1">
              <div
                className={`h-2 rounded-full transition-colors ${
                  completed ? "bg-red-600" : "bg-red-100"
                }`}
              />
              <span
                className={`truncate text-[11px] font-semibold ${
                  completed ? "text-red-700" : "text-neutral-400"
                }`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}