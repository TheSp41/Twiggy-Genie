"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ChatMessage } from "@/types";
import { Wrench, Volume2, Square } from "lucide-react";

interface MessageListProps {
  messages: ChatMessage[];
}

export default function MessageList({ messages }: MessageListProps) {
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const handleToggleSpeak = (msg: ChatMessage) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    if (speakingId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const clean = msg.content.replace(/[#*_`|]/g, "").replace(/\n+/g, ". ");
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = "en-IN";
    utterance.rate = 1.05;
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);

    setSpeakingId(msg.id);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-6">
      {messages.map((msg) => {
        const isUser = msg.role === "user";
        const isSpeaking = speakingId === msg.id;

        return (
          <div
            key={msg.id}
            className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
          >
            {!isUser && msg.toolCalls && msg.toolCalls.length > 0 && (
              <div className="mb-1.5 flex flex-wrap gap-1.5">
                {msg.toolCalls.map((tool) => (
                  <span
                    key={tool.id}
                    className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700"
                  >
                    <Wrench className="h-3 w-3" />
                    {tool.name}
                  </span>
                ))}
              </div>
            )}

            <div
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm sm:text-base ${
                isUser
                  ? "rounded-br-sm bg-red-600 font-medium text-white"
                  : "rounded-bl-sm border border-red-100 bg-white text-black"
              }`}
            >
              {isUser ? (
                msg.content
              ) : (
                <>
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      table: ({ ...props }) => (
                        <div className="my-2 overflow-x-auto">
                          <table
                            className="w-full border-collapse text-sm"
                            {...props}
                          />
                        </div>
                      ),
                      th: ({ ...props }) => (
                        <th
                          className="border border-red-100 bg-red-50 px-3 py-1.5 text-left font-semibold text-red-900"
                          {...props}
                        />
                      ),
                      td: ({ ...props }) => (
                        <td
                          className="border border-red-100 px-3 py-1.5"
                          {...props}
                        />
                      ),
                      ul: ({ ...props }) => (
                        <ul
                          className="my-2 list-disc space-y-1 pl-5"
                          {...props}
                        />
                      ),
                      ol: ({ ...props }) => (
                        <ol
                          className="my-2 list-decimal space-y-1 pl-5"
                          {...props}
                        />
                      ),
                      p: ({ ...props }) => (
                        <p className="mb-2 last:mb-0" {...props} />
                      ),
                      strong: ({ ...props }) => (
                        <strong
                          className="font-semibold text-neutral-900"
                          {...props}
                        />
                      ),
                    }}
                  >
                    {msg.content}
                  </ReactMarkdown>

                  {msg.content && (
                    <button
                      type="button"
                      onClick={() => handleToggleSpeak(msg)}
                      aria-label={
                        isSpeaking ? "Stop reading" : "Read message aloud"
                      }
                      className="mt-2 inline-flex items-center gap-1 rounded-full border border-red-100 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                    >
                      {isSpeaking ? (
                        <>
                          <Square className="h-3 w-3 fill-current" />
                          Stop
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5" />
                          Listen
                        </>
                      )}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}