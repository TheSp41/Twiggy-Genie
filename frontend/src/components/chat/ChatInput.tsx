"use client";

import { SubmitEvent, useState } from "react";
import { ArrowUp, Mic, MicOff } from "lucide-react";
import { VoiceLang } from "@/hooks/useVoice";

interface ChatInputProps {
  onSend: (text: string) => void;
  disabled?: boolean;
  voiceSupported?: boolean;
  isListening?: boolean;
  voiceLang?: VoiceLang;
  onToggleListening?: () => void;
  onToggleLang?: () => void;
}

export default function ChatInput({
  onSend,
  disabled = false,
  voiceSupported = false,
  isListening = false,
  voiceLang = "en-IN",
  onToggleListening,
  onToggleLang,
}: ChatInputProps) {
  const [value, setValue] = useState("");

  const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setValue("");
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto flex w-full max-w-2xl items-center gap-2 rounded-full border-2 border-red-500 bg-white p-2 pl-5 shadow-lg shadow-red-900/15 transition focus-within:border-red-600 focus-within:ring-4 focus-within:ring-red-200"
    >
      <input
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={
          isListening
            ? "Listening... speak your order"
            : "describe what you want to order"
        }
        disabled={disabled}
        className="w-full bg-transparent text-base text-black placeholder:text-neutral-500 focus:outline-none disabled:opacity-60"
      />

      {voiceSupported && onToggleLang && onToggleListening && (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleLang}
            title="Switch voice language (English / Hindi-Hinglish)"
            className="rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-extrabold text-red-700 transition hover:bg-red-100"
          >
            {voiceLang === "en-IN" ? "EN" : "HI"}
          </button>

          <button
            type="button"
            onClick={onToggleListening}
            aria-label={isListening ? "Stop listening" : "Start voice order"}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition ${
              isListening
                ? "animate-pulse bg-red-700 text-white"
                : "bg-red-50 text-red-600 hover:bg-red-100"
            }`}
          >
            {isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </button>
        </div>
      )}

      <button
        type="submit"
        disabled={disabled || !value.trim()}
        aria-label="Send order request"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-600 text-white transition hover:bg-red-700 active:scale-95 disabled:cursor-not-allowed disabled:bg-red-300"
      >
        <ArrowUp className="h-5 w-5 stroke-[2.5]" />
      </button>
    </form>
  );
}