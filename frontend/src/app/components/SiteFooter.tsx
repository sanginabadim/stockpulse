export function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-slate-200/80 bg-white/80 dark:border-slate-800 dark:bg-slate-900/80">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-slate-500 dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-extrabold text-slate-800 dark:text-slate-200">StockPulse</span>
          <span>•</span>
          <span>Django REST Framework + Next.js App Router</span>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <a
            href="http://127.0.0.1:8000/api/products/"
            target="_blank"
            rel="noreferrer"
            className="transition hover:text-indigo-600 dark:hover:text-indigo-400"
          >
            API محصولات
          </a>
          <a
            href="http://127.0.0.1:8000/api/orders/"
            target="_blank"
            rel="noreferrer"
            className="transition hover:text-indigo-600 dark:hover:text-indigo-400"
          >
            API سفارش‌ها
          </a>
          <a
            href="http://127.0.0.1:8000/admin/"
            target="_blank"
            rel="noreferrer"
            className="transition hover:text-indigo-600 dark:hover:text-indigo-400"
          >
            پنل ادمین
          </a>
        </div>
      </div>
    </footer>
  );
}