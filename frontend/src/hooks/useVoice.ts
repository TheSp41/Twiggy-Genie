"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type VoiceLang = "en-IN" | "hi-IN";

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      [index: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function useVoice(onTranscript: (text: string) => void) {
  const [isListening, setIsListening] = useState(false);
  const [lang, setLang] = useState<VoiceLang>("en-IN");
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(true);
  const [isSupported, setIsSupported] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    setIsSupported(true);
    const rec = new SpeechRec();
    rec.interimResults = false;
    rec.continuous = false;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) onTranscript(transcript);
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);

    recognitionRef.current = rec;
    return () => rec.stop();
  }, [onTranscript]);

  const toggleListening = useCallback(() => {
    const rec = recognitionRef.current;
    if (!rec) return;

    if (isListening) {
      rec.stop();
      setIsListening(false);
    } else {
      rec.lang = lang;
      rec.start();
      setIsListening(true);
    }
  }, [isListening, lang]);

  const speak = useCallback(
    (text: string) => {
      if (!voiceReplyEnabled || typeof window === "undefined" || !window.speechSynthesis) {
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      utterance.rate = 1.05;
      window.speechSynthesis.speak(utterance);
    },
    [lang, voiceReplyEnabled]
  );

  const toggleLang = useCallback(() => {
    setLang((prev) => (prev === "en-IN" ? "hi-IN" : "en-IN"));
  }, []);

  return {
    isSupported,
    isListening,
    lang,
    voiceReplyEnabled,
    setVoiceReplyEnabled,
    toggleListening,
    toggleLang,
    speak,
  };
}