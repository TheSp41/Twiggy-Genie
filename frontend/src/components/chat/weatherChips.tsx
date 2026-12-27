"use client";

import { useEffect, useState } from "react";
import { CloudRain, Sun, Moon, Sparkles } from "lucide-react";

const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Delhi: { lat: 28.6139, lng: 77.209 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
  Pune: { lat: 18.5204, lng: 73.8567 },
};

const OPEN_METEO_BASE =
  process.env.NEXT_PUBLIC_OPEN_METEO_URL ||
  "https://api.open-meteo.com/v1/forecast";

interface WeatherChipsProps {
  city?: string;
  onSelectPrompt: (prompt: string) => void;
}

export default function WeatherChips({
  city = "Bengaluru",
  onSelectPrompt,
}: WeatherChipsProps) {
  const [temp, setTemp] = useState<number | null>(null);
  const [isRainy, setIsRainy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchWeather() {
      const coords = CITY_COORDS[city] ?? CITY_COORDS.Bengaluru;
      const url = `${OPEN_METEO_BASE}?latitude=${coords.lat}&longitude=${coords.lng}&current=temperature_2m,precipitation`;

      try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return;

        const data = await res.json();
        if (typeof data?.current?.temperature_2m === "number") {
          setTemp(Math.round(data.current.temperature_2m));
        }
        if (typeof data?.current?.precipitation === "number") {
          setIsRainy(data.current.precipitation > 0);
        }
      } catch {
        // Ignore abort/network errors; chips still render with time-of-day fallback
      }
    }

    fetchWeather();
    return () => controller.abort();
  }, [city]);

  const hour = new Date().getHours();
  const timeSlot =
    hour < 11 ? "Morning" : hour < 16 ? "Lunch" : hour < 21 ? "Evening" : "Late night";

  const suggestions = [
    isRainy
      ? "Rainy mood: something hot & spicy under ₹300"
      : timeSlot === "Morning"
      ? "Light South Indian breakfast under ₹250"
      : timeSlot === "Late night"
      ? "Quick late-night biryani under 30 mins"
      : "Best veg combo under ₹350, fast delivery",
    "Kuch teekha mangwa do ₹300 ke andar, no peanuts",
    "High-rated Jain friendly meal under ₹400",
  ];

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-3">
      <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
        {isRainy ? (
          <CloudRain className="h-3.5 w-3.5" />
        ) : hour >= 20 || hour < 6 ? (
          <Moon className="h-3.5 w-3.5" />
        ) : (
          <Sun className="h-3.5 w-3.5" />
        )}
        <span>
          {timeSlot} in {city}
          {temp !== null ? ` · ${temp}°C` : ""}
          {isRainy ? " · Rainy" : ""}
        </span>
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        {suggestions.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => onSelectPrompt(prompt)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white hover:text-red-600 sm:text-sm"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            {prompt}
          </button>
        ))}
      </div>
    </div>
  );
}