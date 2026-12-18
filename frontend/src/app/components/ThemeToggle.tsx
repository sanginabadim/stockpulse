"use client";

import { useEffect, useState } from "react";

type ThemeMode = "light" | "dark" | "system";

function applyThemeMode(mode: ThemeMode) {
  const root = document.documentElement;
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const isDark = mode === "dark" || (mode === "system" && prefersDark);
  root.classList.toggle("dark", isDark);
  try {
    localStorage.setItem("stockpulse-theme", mode);
  } catch {
    // ignore storage errors
  }
}

export function ThemeToggle() {
  const [mode, setMode] = useState<ThemeMode>("system");

  useEffect(() => {
    let current: ThemeMode = "system";
    try {
      const saved = localStorage.getItem("stockpulse-theme");
      if (saved === "light" || saved === "dark" || saved === "system") {
        current = saved;
      }
    } catch {
      // ignore storage errors
    }
    setMode(current);
    applyThemeMode(current);

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (current === "system") applyThemeMode("system");
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  function selectMode(next: ThemeMode) {
    setMode(next);
    applyThemeMode(next);
  }

  const options: { id: ThemeMode; label: string }[] = [
    { id: "light", label: "☀️" },
    { id: "system", label: "🖥️" },
    { id: "dark", label: "🌙" },
  ];

  return (
    <div
      role="group"
      aria-label="انتخاب تم"
      className="inline-flex rounded-2xl border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800"
    >
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => selectMode(opt.id)}
          title={opt.id}
          className={`rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
            mode === opt.id
              ? "bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-white"
              : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}