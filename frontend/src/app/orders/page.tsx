"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { SignInButton, useAuth } from "@clerk/nextjs";
import { ArrowLeft, ReceiptText } from "lucide-react";
import OrderSection from "@/components/orders/orderSection";
import { Order } from "@/types";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL as string 
).replace(/\/$/, "");

export default function OrdersPage() {
  const { getToken, isSignedIn, isLoaded } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchOrders = useCallback(async () => {
    try {
      const token = await getToken();
      if (!token) return;

      const res = await fetch(`${API_URL}/api/orders`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });

      if (!res.ok) {
        throw new Error(`Failed to load orders (${res.status})`);
      }

      const data = await res.json();
      const raw = Array.isArray(data) ? data : data.orders ?? [];
      setOrders(
        raw.map((o: Order & { order_id?: string }) => ({
          ...o,
          id: o.id ?? o.order_id ?? "",
        }))
      );
      setError(null);
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      setLoading(false);
      return;
    }
    fetchOrders();
  }, [isLoaded, isSignedIn, fetchOrders]);

  const activeOrders = orders.filter(
    (o) => !["DELIVERED", "CANCELLED"].includes(o.status)
  );
  const pastOrders = orders.filter((o) =>
    ["DELIVERED", "CANCELLED"].includes(o.status)
  );

  // Poll every 5s while there are active orders so simulator status updates live
  useEffect(() => {
    if (!isSignedIn || activeOrders.length === 0) return;
    const interval = setInterval(fetchOrders, 5000);
    return () => clearInterval(interval);
  }, [isSignedIn, activeOrders.length, fetchOrders]);

  const handleCancelOrder = async (orderId: string) => {
    try {
      const token = await getToken();
      if (!token) return;

      const res = await fetch(`${API_URL}/api/orders/${orderId}/cancel`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail || body.error || "Could not cancel order");
      }

      setOrders((prev) =>
        prev.map((order) =>
          order.id === orderId ? { ...order, status: "CANCELLED" } : order
        )
      );
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      }
    }
  };

  return (
    <main className="min-h-screen bg-white text-black">
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <div className="mb-8 border-b border-red-100 pb-5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-600 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Twiggy
          </Link>
          <h1 className="mt-2 flex items-center gap-2 text-3xl font-black tracking-tight text-red-600">
            <ReceiptText className="h-7 w-7" />
            Your Orders
          </h1>
        </div>

        {error && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {!isLoaded || loading ? (
          <p className="text-sm text-neutral-500">Loading your orders...</p>
        ) : !isSignedIn ? (
          <div className="rounded-lg border border-neutral-200 p-6 text-center">
            <p className="mb-4 text-sm text-neutral-600">
              Sign in to view and track your Twiggy orders.
            </p>
            <SignInButton mode="modal">
              <button className="rounded-full bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700">
                Sign In
              </button>
            </SignInButton>
          </div>
        ) : (
          <div className="space-y-10">
            <OrderSection
              title="Active Orders"
              orders={activeOrders}
              emptyMessage="No active orders right now."
              accent="red"
              onCancel={handleCancelOrder}
            />
            <OrderSection
              title="Past Orders"
              orders={pastOrders}
              emptyMessage="Your past orders will appear here."
              accent="neutral"
            />
          </div>
        )}
      </div>
    </main>
  );
}