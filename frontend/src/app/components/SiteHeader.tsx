"use client";

import { useEffect, useState } from "react";
import { authHeaders, clearAuthStorage, getStoredUser } from "../lib/auth";
import { AuthModal } from "./AuthModal";
import { ThemeToggle } from "./ThemeToggle";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export function SiteHeader() {
  const [username, setUsername] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setUsername(getStoredUser());
  }, []);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch(`${BASE_URL}/api/auth/logout/`, {
        method: "POST",
        headers: authHeaders(),
      });
    } catch {
      // حتی اگر توکن منقضی یا سرور موقتاً قطع باشد، کلاینت را پاک می‌کنیم
    } finally {
      clearAuthStorage();
      setUsername(null);
      setLoggingOut(false);
      window.dispatchEvent(new Event("stockpulse-auth-changed"));
    }
  }

  function handleAuthSuccess(loggedInUser: string) {
    setUsername(loggedInUser);
    window.dispatchEvent(new Event("stockpulse-auth-changed"));
  }

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-cyan-200/80 bg-[#d5f2f0]/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8 2xl:max-w-[1800px]">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-700 via-cyan-700 to-slate-900 text-sm font-extrabold text-white shadow-md">
              SP
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-xl">
                StockPulse Workspace
              </h1>
              <p className="truncate text-xs text-slate-600 dark:text-slate-400">
                مدیریت موجودی، شارژ سریع، ثبت سفارش اتمی و تاریخچه تراکنش‌ها
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              Django API متصل
            </span>

            {username ? (
              <div className="flex items-center gap-2 rounded-full border border-cyan-200/90 bg-white/80 px-3 py-1 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-100">
                <span className="truncate max-w-[120px]">{username}</span>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="rounded-full bg-rose-50 px-2.5 py-1 text-rose-700 transition hover:bg-rose-100 disabled:opacity-50 dark:bg-rose-950/70 dark:text-rose-300 dark:hover:bg-rose-900/70"
                >
                  {loggingOut ? "خروج..." : "خروج"}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="rounded-full bg-teal-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-teal-700 active:scale-[0.98]"
              >
                ورود
              </button>
            )}

            <ThemeToggle />
          </div>
        </div>
      </header>

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={(loggedInUser) => handleAuthSuccess(loggedInUser)}
      />
    </>
  );
}