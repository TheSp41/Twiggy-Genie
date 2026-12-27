"use client";

import { Suspense, useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { ArrowLeft, Copy, Check, Users, ShoppingBag } from "lucide-react";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL as string
).replace(/\/$/, "");

interface GroupItem {
  member_name: string;
  dish_id: string;
  name: string;
  price: number;
  quantity: number;
}

interface MenuDish {
  dish_id: string;
  name: string;
  price: number;
  veg_type: string;
}

function GroupOrderContent() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const { getToken, isSignedIn } = useAuth();

  const [restaurantName, setRestaurantName] = useState("");
  const [menu, setMenu] = useState<MenuDish[]>([]);
  const [items, setItems] = useState<GroupItem[]>([]);
  const [subtotal, setSubtotal] = useState(0);
  const [memberName, setMemberName] = useState("");
  const [copied, setCopied] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchGroup = useCallback(async () => {
    if (!code) return;
    try {
      const res = await fetch(`${API_URL}/api/group/${code}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail || "Group order not found");
      }
      const data = await res.json();
      setRestaurantName(data.restaurant_name);
      setMenu(data.menu ?? []);
      setItems(data.items ?? []);
      setSubtotal(data.subtotal ?? 0);
      setError(null);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Could not load group order."
      );
    }
  }, [code]);

  useEffect(() => {
    fetchGroup();
    const interval = setInterval(fetchGroup, 4000);
    return () => clearInterval(interval);
  }, [fetchGroup]);

  const handleAddDish = async (dishId: string) => {
    try {
      setError(null);
      const res = await fetch(`${API_URL}/api/group/${code}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          member_name: memberName || "Friend",
          dish_id: dishId,
          quantity: 1,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail || `Could not add dish (${res.status})`);
      }
      await fetchGroup();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not add dish.");
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSyncToCart = async () => {
    try {
      setError(null);
      setIsSyncing(true);
      const token = await getToken();
      if (!token) {
        setError("Please sign in first to load the group cart.");
        return;
      }

      const res = await fetch(`${API_URL}/api/group/${code}/sync-cart`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail || `Failed to sync cart (${res.status})`);
      }

      router.push("/");
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not reach backend to sync cart."
      );
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <main className="mx-auto min-h-screen max-w-3xl bg-white px-4 py-8 text-black">
      <Link
        href="/"
        className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-red-600 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Twiggy
      </Link>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-red-100 pb-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-black text-red-600">
            <Users className="h-6 w-6" />
            Group Order · {restaurantName || code}
          </h1>
          <p className="text-xs text-neutral-500">
            Share this link so friends can add their dishes
          </p>
        </div>
        <button
          type="button"
          onClick={handleCopyLink}
          className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? "Link Copied!" : "Copy Invite Link"}
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="mb-6">
        <label className="mb-1 block text-xs font-bold uppercase text-neutral-600">
          Your Name
        </label>
        <input
          type="text"
          value={memberName}
          onChange={(e) => setMemberName(e.target.value)}
          placeholder="e.g., Rahul"
          className="w-full max-w-xs rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:border-red-500 focus:outline-none"
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <section>
          <h2 className="mb-3 text-sm font-extrabold uppercase text-neutral-700">
            Menu
          </h2>
          <div className="space-y-2">
            {menu.map((dish) => (
              <div
                key={dish.dish_id}
                className="flex items-center justify-between rounded-xl border border-neutral-200 p-3"
              >
                <div>
                  <p className="text-sm font-bold">{dish.name}</p>
                  <p className="text-xs text-neutral-500">₹{dish.price}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleAddDish(dish.dish_id)}
                  className="rounded-full bg-red-600 px-3 py-1 text-xs font-bold text-white hover:bg-red-700"
                >
                  + Add
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-red-100 bg-red-50/40 p-4">
          <h2 className="mb-3 text-sm font-extrabold uppercase text-red-700">
            Group Cart ({items.length})
          </h2>
          {items.length === 0 ? (
            <p className="text-sm text-neutral-500">No items added yet.</p>
          ) : (
            <ul className="mb-4 divide-y divide-red-100">
              {items.map((item, idx) => (
                <li
                  key={`${item.dish_id}-${idx}`}
                  className="flex justify-between py-2 text-sm"
                >
                  <div>
                    <p className="font-semibold">{item.name}</p>
                    <p className="text-xs text-neutral-500">
                      Added by {item.member_name}
                    </p>
                  </div>
                  <span className="font-bold">
                    ₹{item.price * item.quantity}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-center justify-between border-t border-red-200 pt-3 text-base font-extrabold">
            <span>Subtotal</span>
            <span className="text-red-600">₹{subtotal}</span>
          </div>

          {isSignedIn && items.length > 0 && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={handleSyncToCart}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-red-600 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
            >
              <ShoppingBag className="h-4 w-4" />
              {isSyncing ? "Syncing to Cart..." : "Load into My Cart & Checkout"}
            </button>
          )}
        </section>
      </div>
    </main>
  );
}

export default function GroupOrderPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto min-h-screen max-w-3xl bg-white px-4 py-8 text-sm text-neutral-500">
          Loading group order...
        </main>
      }
    >
      <GroupOrderContent />
    </Suspense>
  );
}