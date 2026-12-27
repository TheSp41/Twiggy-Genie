"use client";

import { SubmitEvent, useState } from "react";
import { useUser } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import { CITIES, DIETS } from "@/lib/constants";
import { formatAllergenLabel } from "@/lib/formatters";

interface ProfileFormProps {
  availableAllergens: string[];
}

export default function ProfileForm({ availableAllergens }: ProfileFormProps) {
  const { user } = useUser();
  const router = useRouter();

  const [city, setCity] = useState<string>("Bengaluru");
  const [address, setAddress] = useState<string>("");
  const [diet, setDiet] = useState<string>("veg");
  const [selectedAllergens, setSelectedAllergens] = useState<string[]>([]);
  const [defaultBudget, setDefaultBudget] = useState<number>(500);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const toggleAllergen = (token: string) => {
    setSelectedAllergens((prev) =>
      prev.includes(token) ? prev.filter((a) => a !== token) : [...prev, token]
    );
  };

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);

    const payload = {
      name: user?.fullName || user?.firstName || "Twiggy User",
      email: user?.primaryEmailAddress?.emailAddress,
      city,
      address,
      diet,
      allergens: selectedAllergens,
      default_budget: Number(defaultBudget) || 500,
    };

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error("Backend not connected yet");
      setStatusMsg("Profile saved!");
      router.push("/");
    } catch {
      localStorage.setItem("twiggy_profile", JSON.stringify(payload));
      setStatusMsg("Saved locally (will sync once FastAPI backend is running).");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-xl rounded-3xl bg-white p-6 text-black shadow-2xl sm:p-8">
      <div className="mb-6 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-600 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Twiggy
        </Link>
        <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
          Food Safety Profile
        </span>
      </div>

      <h1 className="text-2xl font-black tracking-tight text-black">
        Your Ordering Preferences
      </h1>
      <p className="mt-1 text-sm text-neutral-600">
        Twiggy enforces your diet and allergens in backend code on every order.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-bold text-black">City</label>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-black focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-100"
            >
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-bold text-black">
              Default Budget (₹)
            </label>
            <input
              type="number"
              min={100}
              max={10000}
              step={50}
              value={defaultBudget}
              onChange={(e) => setDefaultBudget(Number(e.target.value))}
              required
              className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-black focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-100"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-bold text-black">
            Delivery Address
          </label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Flat 402, Indiranagar 100ft Road"
            required
            className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-black placeholder:text-neutral-400 focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-100"
          />
        </div>

        <div>
          <label className="mb-2 block text-sm font-bold text-black">Diet</label>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {DIETS.map((option) => {
              const active = diet === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setDiet(option.value)}
                  className={`rounded-xl border-2 px-3 py-2 text-sm font-bold transition ${
                    active
                      ? "border-red-600 bg-red-600 text-white"
                      : "border-neutral-200 bg-white text-black hover:border-red-300"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="mb-2 block text-sm font-bold text-black">
            Allergens (hard-blocked from cart)
          </label>
          <div className="flex flex-wrap gap-2">
            {availableAllergens.map((token) => {
              const active = selectedAllergens.includes(token);
              return (
                <button
                  key={token}
                  type="button"
                  onClick={() => toggleAllergen(token)}
                  className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3.5 py-1.5 text-sm font-semibold transition ${
                    active
                      ? "border-red-600 bg-red-50 text-red-700"
                      : "border-neutral-200 bg-white text-black hover:border-red-300"
                  }`}
                >
                  {active && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  {formatAllergenLabel(token)}
                </button>
              );
            })}
          </div>
        </div>

        {statusMsg && (
          <p className="rounded-xl bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700">
            {statusMsg}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-full bg-red-600 py-3 text-base font-extrabold text-white shadow-md transition hover:bg-red-700 active:scale-[0.99] disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save Profile"}
        </button>
      </form>
    </div>
  );
}