"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@clerk/nextjs";
import Navbar from "@/components/layout/Navbar";
import HeroGreeting from "@/components/chat/HeroGreetings";
import ChatInput from "@/components/chat/ChatInput";
import MessageList from "@/components/chat/MessageList";
import CartButton from "@/components/cart/CartButton";
import CartPopup from "@/components/cart/CartPopup";
import { useVoice } from "@/hooks/useVoice";
import { CartItem, ChatMessage } from "@/types";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL as string
).replace(/\/$/, "");

const CART_MUTATING_TOOLS = new Set([
  "add_to_cart",
  "remove_from_cart",
  "update_cart_quantity",
  "clear_cart",
  "place_order",
]);

export default function HomePage() {
  const { getToken, isSignedIn } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [mealLabel, setMealLabel] = useState("");
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const hasStarted = messages.length > 0;
  const totalCartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const fetchCart = useCallback(async () => {
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch(`${API_URL}/api/cart`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        console.warn("fetchCart failed:", res.status);
        return;
      }
      const data = await res.json();
      setCartItems(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      console.warn("fetchCart error:", err);
    }
  }, [getToken]);

  const fetchSuggestions = useCallback(async () => {
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch(`${API_URL}/api/suggestions`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        console.warn("fetchSuggestions failed:", res.status);
        return;
      }
      const data = await res.json();
      setMealLabel(typeof data.meal === "string" ? data.meal : "");
      setSuggestions(Array.isArray(data.prompts) ? data.prompts : []);
    } catch (err) {
      console.warn("fetchSuggestions error:", err);
    }
  }, [getToken]);

  const subscribeToOrderTracking = useCallback(
    async (orderId: string) => {
      try {
        const token = await getToken();
        if (!token) return;

        const res = await fetch(`${API_URL}/api/orders/${orderId}/events`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || !res.body) return;

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let lastStatus = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";

          for (const frame of frames) {
            const line = frame.trim();
            if (!line.startsWith("data:")) continue;
            const data = JSON.parse(line.slice(5).trim());
            if (!data.status || data.status === lastStatus) continue;
            lastStatus = data.status;

            const etaText =
              data.status === "DELIVERED"
                ? "Enjoy your meal!"
                : data.status === "CANCELLED"
                ? "Order was cancelled."
                : `ETA: ${data.eta_minutes} mins`;

            setMessages((prev) => [
              ...prev,
              {
                id: crypto.randomUUID(),
                role: "assistant",
                content: `**Live Order Update (\`${orderId.slice(0, 8)}\`)**: Status is now **${data.status.replaceAll("_", " ")}** — ${etaText}`,
              },
            ]);
          }
        }
      } catch (err) {
        console.warn("Order SSE closed:", err);
      }
    },
    [getToken]
  );

  useEffect(() => {
    if (isSignedIn) {
      fetchCart();
      fetchSuggestions();
    }
  }, [isSignedIn, fetchCart, fetchSuggestions]);

  const handleSend = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isStreaming) return;

      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        content: trimmed,
      };
      const assistantId = crypto.randomUUID();
      const assistantMsg: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        toolCalls: [],
      };

      const historyPayload = messages.map(({ role, content }) => ({
        role,
        content,
      }));

      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setIsStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const token = await getToken();
        if (!token) {
          throw new Error("Please sign in to chat with Twiggy Genie.");
        }

        const res = await fetch(`${API_URL}/api/chat/stream`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            message: trimmed,
            history: historyPayload,
          }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          throw new Error(`Backend returned ${res.status}`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";

          for (const frame of frames) {
            const line = frame.trim();
            if (!line.startsWith("data:")) continue;

            const payload = JSON.parse(line.slice(5).trim());

            if (payload.type === "tool_start") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        toolCalls: [
                          ...(m.toolCalls ?? []),
                          {
                            id: crypto.randomUUID(),
                            name: payload.tool,
                            status: "running",
                          },
                        ],
                      }
                    : m
                )
              );
            } else if (payload.type === "tool_end") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        toolCalls: (m.toolCalls ?? []).map((t) =>
                          t.name === payload.tool && t.status === "running"
                            ? { ...t, status: "done" }
                            : t
                        ),
                      }
                    : m
                )
              );
              if (CART_MUTATING_TOOLS.has(payload.tool)) {
                fetchCart();
              }
              if (payload.tool === "place_order") {
                fetchSuggestions();
              }
            } else if (payload.type === "order_placed" && payload.order_id) {
              subscribeToOrderTracking(payload.order_id);
            } else if (payload.type === "token" && payload.content) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: m.content + payload.content }
                    : m
                )
              );
            } else if (payload.type === "error") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, content: `Error: ${payload.message}` }
                    : m
                )
              );
            }
          }
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name !== "AbortError") {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, content: `Error: ${err.message}` }
                : m
            )
          );
        }
      } finally {
        setIsStreaming(false);
        abortRef.current = null;
      }
    },
    [
      getToken,
      isStreaming,
      messages,
      fetchCart,
      fetchSuggestions,
      subscribeToOrderTracking,
    ]
  );

  const {
    isSupported: voiceSupported,
    isListening,
    lang: voiceLang,
    toggleListening,
    toggleLang,
  } = useVoice(handleSend);

  const handleResetChat = () => {
    abortRef.current?.abort();
    setMessages([]);
    setIsStreaming(false);
    if (isSignedIn) {
      fetchSuggestions();
    }
  };

  const handleRemoveCartItem = async (dishId: string) => {
    setCartItems((prev) => prev.filter((item) => item.dish_id !== dishId));
    try {
      const token = await getToken();
      if (!token) return;
      await fetch(`${API_URL}/api/cart/${dishId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      fetchCart();
    }
  };

  const handleClearCart = async () => {
    setCartItems([]);
    try {
      const token = await getToken();
      if (!token) return;
      await fetch(`${API_URL}/api/cart`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      fetchCart();
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-white text-black">
      <Navbar onResetChat={handleResetChat} />

      {!hasStarted ? (
        <main className="flex flex-1 flex-col items-center justify-center gap-6 px-4 pb-20">
          <HeroGreeting />
          <ChatInput
            onSend={handleSend}
            disabled={isStreaming}
            voiceSupported={voiceSupported}
            isListening={isListening}
            voiceLang={voiceLang}
            onToggleListening={toggleListening}
            onToggleLang={toggleLang}
          />
          {suggestions.length > 0 && (
            <div className="flex max-w-2xl flex-col items-center gap-2">
              {mealLabel && (
                <span className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
                  {mealLabel} picks
                </span>
              )}
              <div className="flex flex-wrap justify-center gap-2">
                {suggestions.map((prompt, idx) => (
                  <button
                    key={`${prompt}-${idx}`}
                    type="button"
                    disabled={isStreaming}
                    onClick={() => handleSend(prompt)}
                    className="rounded-full border border-red-200 bg-red-50 px-3.5 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}
        </main>
      ) : (
        <main className="flex flex-1 flex-col justify-between pb-24">
          <div className="flex-1 overflow-y-auto">
            <MessageList messages={messages} />
          </div>
          <div className="sticky bottom-0 bg-gradient-to-t from-white via-white to-transparent px-4 pb-6 pt-4">
            <ChatInput
              onSend={handleSend}
              disabled={isStreaming}
              voiceSupported={voiceSupported}
              isListening={isListening}
              voiceLang={voiceLang}
              onToggleListening={toggleListening}
              onToggleLang={toggleLang}
            />
            {suggestions.length > 0 && (
              <div className="mx-auto mt-2.5 flex max-w-2xl flex-wrap justify-center gap-2">
                {suggestions.map((prompt, idx) => (
                  <button
                    key={`${prompt}-${idx}`}
                    type="button"
                    disabled={isStreaming}
                    onClick={() => handleSend(prompt)}
                    className="rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}
          </div>
        </main>
      )}

      <CartPopup
        isOpen={isCartOpen}
        items={cartItems}
        onClose={() => setIsCartOpen(false)}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={handleClearCart}
      />
      <CartButton
        itemCount={totalCartCount}
        onClick={() => setIsCartOpen((prev) => !prev)}
      />
    </div>
  );
}