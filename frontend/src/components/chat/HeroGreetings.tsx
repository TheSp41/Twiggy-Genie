"use client";

export default function HeroGreeting() {
  return (
    <div className="flex flex-col items-center justify-center px-4 text-center">
      <h1 className="select-none text-7xl font-black tracking-tight text-red-600 sm:text-8xl md:text-9xl">
        Twiggy
      </h1>
      <p className="mt-3 text-base font-medium text-neutral-700 sm:text-lg">
        Fast, safe food ordering powered by MCP.
      </p>
    </div>
  );
}