"use client";

import { ShoppingBag } from "lucide-react";

interface CartButtonProps {
  itemCount: number;
  onClick: () => void;
}

export default function CartButton({ itemCount, onClick }: CartButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Open cart"
      className="fixed bottom-6 right-6 z-40 flex h-16 w-16 items-center justify-center rounded-full bg-red-600 text-white shadow-xl shadow-red-300 transition hover:scale-105 hover:bg-red-700 active:scale-95"
    >
      <ShoppingBag className="h-7 w-7" />
      {itemCount > 0 && (
        <span className="absolute -right-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-red-600 bg-white px-1 text-xs font-extrabold text-red-600">
          {itemCount}
        </span>
      )}
    </button>
  );
}