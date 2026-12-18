"use client";

export default function Error({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <main className="mx-auto max-w-lg p-10 text-center" dir="rtl">
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 space-y-4">
        <h2 className="text-lg font-bold text-red-700">خطا در ارتباط با سرور</h2>
        <p className="text-sm text-red-600">
          {error.message || "مشکلی در دریافت اطلاعات رخ داد."}
        </p>
        <button
          type="button"
          onClick={reset}
          className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-red-700 transition"
        >
          تلاش مجدد
        </button>
      </div>
    </main>
  );
}