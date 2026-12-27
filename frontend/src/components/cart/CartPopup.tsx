"use client";

import { CartItem } from "@/types";
import { X, Trash2 } from "lucide-react";

interface CartPopupProps {
  isOpen: boolean;
  items: CartItem[];
  onClose: () => void;
  onRemoveItem: (dishId: string) => void;
  onClearCart?: () => void;
}

export default function CartPopup({
  isOpen,
  items,
  onClose,
  onRemoveItem,
  onClearCart,
}: CartPopupProps) {
  if (!isOpen) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <div className="fixed bottom-24 right-6 z-50 w-80 max-w-[calc(100vw-3rem)] overflow-hidden rounded-3xl border-2 border-red-500 bg-white shadow-2xl sm:w-96">
      <div className="flex items-center justify-between bg-red-600 px-5 py-3.5 text-white">
        <h2 className="text-base font-extrabold tracking-tight">Your Cart</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close cart"
          className="rounded-full p-1 transition hover:bg-red-700"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="max-h-72 overflow-y-auto p-4">
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm font-medium text-neutral-600">
            Your cart is empty. Ask Twiggy Genie to add something tasty!
          </p>
        ) : (
          <ul className="divide-y divide-red-100">
            {items.map((item, idx) => (
              <li
                key={`${item.dish_id}-${idx}`}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-black">{item.name}</p>
                  <p className="truncate text-xs text-neutral-600">
                    {item.restaurant_name} · Qty {item.quantity}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-black">
                    ₹{item.price * item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.dish_id)}
                    aria-label={`Remove ${item.name}`}
                    className="rounded-full p-1 text-neutral-500 transition hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {items.length > 0 && (
        <div className="space-y-2.5 border-t border-red-100 bg-red-50/60 px-5 py-3.5">
          <div className="flex items-center justify-between text-base font-extrabold text-black">
            <span>Total</span>
            <span className="text-red-600">₹{subtotal}</span>
          </div>
          {onClearCart && (
            <button
              type="button"
              onClick={onClearCart}
              className="w-full rounded-full border border-red-200 bg-white py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
            >
              Clear Cart
            </button>
          )}
        </div>
      )}
    </div>
  );
}