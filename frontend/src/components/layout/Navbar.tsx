"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { SignInButton, UserButton, useAuth } from "@clerk/nextjs";
import { Plus, ReceiptText, User, Users } from "lucide-react";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL as string
).replace(/\/$/, "");

interface NavbarProps {
  onResetChat: () => void;
}

export default function Navbar({ onResetChat }: NavbarProps) {
  const router = useRouter();
  const { getToken, isSignedIn, isLoaded } = useAuth();

  const handleStartGroup = async () => {
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch(`${API_URL}/api/group`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        const data = await res.json();
        router.push(`/group/${data.code}`);
      }
    } catch {
      // Ignore transient errors
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-red-100 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
        <button
          type="button"
          onClick={onResetChat}
          className="text-xl font-black tracking-tight text-red-600"
        >
          Twiggy-Genie
        </button>

        <div className="flex items-center gap-2 sm:gap-3">
          {isLoaded && isSignedIn && (
            <>
              <button
                type="button"
                onClick={handleStartGroup}
                className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 transition hover:bg-red-100 sm:text-sm"
              >
                <Users className="h-4 w-4" />
                <span className="hidden sm:inline">Group Order</span>
              </button>

              <Link
                href="/orders"
                className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-50 sm:text-sm"
              >
                <ReceiptText className="h-4 w-4" />
                <span className="hidden sm:inline">Orders</span>
              </Link>

              <Link
                href="/profile"
                className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-50 sm:text-sm"
              >
                <User className="h-4 w-4" />
                <span className="hidden sm:inline">Profile</span>
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={onResetChat}
            className="inline-flex items-center gap-1 rounded-full bg-red-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-red-700 sm:text-sm"
          >
            <Plus className="h-4 w-4" />
            New Chat
          </button>

          {isLoaded && !isSignedIn && (
            <SignInButton mode="modal">
              <button
                type="button"
                className="rounded-full border border-red-600 px-3.5 py-1.5 text-xs font-bold text-red-600 transition hover:bg-red-50 sm:text-sm"
              >
                Sign In
              </button>
            </SignInButton>
          )}

          {isLoaded && isSignedIn && <UserButton />}
        </div>
      </div>
    </header>
  );
}