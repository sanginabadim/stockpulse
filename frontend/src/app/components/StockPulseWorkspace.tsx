"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authHeaders } from "../lib/auth";
import type { Order, Product, StockMovement } from "../types";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";
const AUTH_REQUIRED_MSG = "ابتدا وارد حساب کاربری شوید.";

function toNum(v: number | string | null | undefined): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function getPrice(p: Product): number {
  return toNum(p.price ?? p.unit_price ?? 0);
}

function makeIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function StockPulseWorkspace({
  initialProducts,
  initialOrders,
  initialMovements,
}: {
  initialProducts: Product[];
  initialOrders: Order[];
  initialMovements: StockMovement[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"desk" | "orders" | "movements">("desk");
  const [query, setQuery] = useState("");
  const [orderSearch, setOrderSearch] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "in_stock" | "low_stock">("all");
  const [cart, setCart] = useState<Record<number, number>>({});
  const [orderKey, setOrderKey] = useState<string>(() => makeIdempotencyKey());
  const [submitting, setSubmitting] = useState(false);
  const [busyProductId, setBusyProductId] = useState<number | null>(null);
  const [conflictError, setConflictError] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // فرم افزودن کالا
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newSku, setNewSku] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newStock, setNewStock] = useState("10");

  // ویرایش سریع قیمت و دلتای دلخواه
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editPrice, setEditPrice] = useState("");
  const [deltaInput, setDeltaInput] = useState("10");
  const [deltaNote, setDeltaNote] = useState("");

  useEffect(() => {
    function onAuthChanged() {
      setToast(null);
      router.refresh();
    }
    window.addEventListener("stockpulse-auth-changed", onAuthChanged);
    return () => window.removeEventListener("stockpulse-auth-changed", onAuthChanged);
  }, [router]);

  const filteredProducts = initialProducts.filter((p) => {
    const q = query.trim().toLowerCase();
    const match = !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
    if (!match) return false;
    if (filterMode === "in_stock") return toNum(p.stock) > 0;
    if (filterMode === "low_stock") return toNum(p.stock) > 0 && toNum(p.stock) <= 5;
    return true;
  });

  const filteredOrders = initialOrders.filter((o) => {
    const q = orderSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      String(o.id).includes(q) ||
      o.items.some(
        (i) => i.product_name.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q)
      )
    );
  });

  const cartEntries = Object.entries(cart)
    .map(([id, qty]) => ({ id: Number(id), qty: toNum(qty) }))
    .filter(({ qty }) => qty > 0)
    .map(({ id, qty }) => {
      const product = initialProducts.find((p) => p.id === id);
      if (!product) return null;
      const unitPrice = getPrice(product);
      return { product, qty, unitPrice, lineTotal: unitPrice * qty };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const totalCartQty = cartEntries.reduce((s, x) => s + x.qty, 0);
  const totalCartAmount = cartEntries.reduce((s, x) => s + x.lineTotal, 0);
  const lowStockCount = initialProducts.filter((p) => toNum(p.stock) > 0 && toNum(p.stock) <= 5).length;
  const totalRevenue = initialOrders.reduce((s, o) => s + toNum(o.total_amount), 0);

  const setQty = (product: Product, next: number) => {
    const max = toNum(product.stock);
    const clamped = Math.max(0, Math.min(max, next));
    setCart((prev) => {
      const copy = { ...prev };
      if (clamped === 0) delete copy[product.id];
      else copy[product.id] = clamped;
      return copy;
    });
  };

  async function adjustStock(productId: number, delta: number, note?: string) {
    setBusyProductId(productId);
    setToast(null);
    try {
      const res = await fetch(`${BASE_URL}/api/products/${productId}/stock/`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ delta, note }),
      });
      if (res.status === 401) {
        setToast({ type: "err", text: AUTH_REQUIRED_MSG });
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "err", text: data.detail || "خطا در تغییر موجودی" });
        return;
      }
      setToast({ type: "ok", text: `موجودی «${data.name}» به ${data.stock} عدد رسید.` });
      router.refresh();
    } catch {
      setToast({ type: "err", text: "ارتباط با سرور برقرار نشد." });
    } finally {
      setBusyProductId(null);
    }
  }

  async function handleSavePrice(e: React.FormEvent) {
    e.preventDefault();
    if (!editingProduct) return;
    setBusyProductId(editingProduct.id);
    setToast(null);
    try {
      const res = await fetch(`${BASE_URL}/api/products/${editingProduct.id}/`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ price: toNum(editPrice) }),
      });
      if (res.status === 401) {
        setToast({ type: "err", text: AUTH_REQUIRED_MSG });
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "err", text: data.detail || "خطا در ویرایش قیمت." });
        return;
      }
      setToast({ type: "ok", text: `قیمت «${data.name}» به‌روزرسانی شد.` });
      setEditingProduct(null);
      router.refresh();
    } catch {
      setToast({ type: "err", text: "ارتباط با سرور برقرار نشد." });
    } finally {
      setBusyProductId(null);
    }
  }

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    setToast(null);
    try {
      const res = await fetch(`${BASE_URL}/api/products/`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          name: newName.trim(),
          sku: newSku.trim().toUpperCase(),
          price: toNum(newPrice),
          stock: toNum(newStock),
        }),
      });
      if (res.status === 401) {
        setToast({ type: "err", text: AUTH_REQUIRED_MSG });
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "err", text: "اطلاعات کالا را بررسی کنید (SKU تکراری نباشد)." });
        return;
      }
      setToast({ type: "ok", text: `کالای «${data.name}» اضافه شد.` });
      setNewName("");
      setNewSku("");
      setNewPrice("");
      setNewStock("10");
      setShowAddForm(false);
      router.refresh();
    } catch {
      setToast({ type: "err", text: "ارتباط با سرور برقرار نشد." });
    }
  }

  async function handleSubmitOrder() {
    if (cartEntries.length === 0) return;
    setSubmitting(true);
    setToast(null);
    setConflictError(false);
    try {
      const res = await fetch(`${BASE_URL}/api/orders/`, {
        method: "POST",
        headers: authHeaders({ "Idempotency-Key": orderKey }),
        body: JSON.stringify({
          items: cartEntries.map(({ product, qty }) => ({ product_id: product.id, qty })),
        }),
      });
      if (res.status === 401) {
        setToast({ type: "err", text: AUTH_REQUIRED_MSG });
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setConflictError(res.status === 409);
        setToast({ type: "err", text: data.detail || "خطا در ثبت سفارش" });
        return;
      }
      setToast({
        type: "ok",
        text: `سفارش #${data.id} به مبلغ ${toNum(data.total_amount).toLocaleString()} تومان ثبت شد.`,
      });
      setCart({});
      setOrderKey(makeIdempotencyKey());
      router.refresh();
    } catch {
      setToast({ type: "err", text: "ارتباط با سرور برقرار نشد." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5 pb-28 lg:pb-8">
      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <div className="sp-card-enter rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">کالاهای فعال</p>
          <p className="mt-1 text-2xl font-extrabold dark:text-white">{initialProducts.length}</p>
        </div>
        <div className="sp-card-enter rounded-2xl border border-amber-300/70 bg-amber-50/85 p-4 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md dark:border-amber-800/60 dark:bg-amber-950/40">
          <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">کم‌موجود (≤ ۵)</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-950 dark:text-amber-200">{lowStockCount}</p>
        </div>
        <div className="sp-card-enter rounded-2xl border border-sky-200/80 bg-sky-50/85 p-4 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md dark:border-sky-800/60 dark:bg-sky-950/40">
          <p className="text-xs text-sky-800 dark:text-sky-300">سفارش‌ها</p>
          <p className="mt-1 text-2xl font-extrabold text-sky-950 dark:text-sky-200">{initialOrders.length}</p>
        </div>
        <div className="sp-card-enter rounded-2xl bg-gradient-to-br from-teal-600 via-cyan-700 to-indigo-700 p-4 text-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md">
          <p className="text-xs text-cyan-100">مجموع فروش</p>
          <p className="mt-1 text-xl font-extrabold">{totalRevenue.toLocaleString()} تومان</p>
        </div>
      </div>

      {toast && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm font-medium ${
            toast.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
              : "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200"
          }`}
        >
          <span>{toast.text}</span>
          <div className="flex items-center gap-2">
            {conflictError && (
              <button
                type="button"
                onClick={() => {
                  setConflictError(false);
                  router.refresh();
                }}
                className="rounded-lg bg-rose-700 px-2.5 py-1 text-xs font-bold text-white"
              >
                همگام‌سازی موجودی
              </button>
            )}
            <button type="button" onClick={() => setToast(null)} className="text-xs opacity-75">
              بستن
            </button>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid grid-cols-3 rounded-2xl border border-slate-200 bg-white/95 p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex">
          {[
            { id: "desk", label: "میز سفارش" },
            { id: "orders", label: `تاریخچه (${initialOrders.length})` },
            { id: "movements", label: `حرکت انبار (${initialMovements.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`rounded-xl px-3 py-2 text-xs font-bold transition sm:px-4 sm:text-sm ${
                tab === t.id
                  ? "bg-slate-900 text-white dark:bg-teal-600"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "desk" && (
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="rounded-2xl bg-teal-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-teal-700"
          >
            {showAddForm ? "بستن فرم" : "+ کالای جدید"}
          </button>
        )}

        {tab === "orders" && (
          <a
            href={`${BASE_URL}/api/orders/export.csv`}
            className="rounded-2xl bg-emerald-600 px-4 py-2.5 text-center text-sm font-bold text-white hover:bg-emerald-700"
          >
            دانلود CSV
          </a>
        )}
      </div>

      {tab === "desk" && showAddForm && (
        <form
          onSubmit={handleCreateProduct}
          className="sp-card-enter grid grid-cols-1 gap-3 rounded-3xl border border-slate-200 bg-white/95 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-5"
        >
          <input
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="نام کالا"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white sm:col-span-2"
          />
          <input
            required
            value={newSku}
            onChange={(e) => setNewSku(e.target.value)}
            placeholder="SKU"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <input
            required
            type="number"
            min={1}
            value={newPrice}
            onChange={(e) => setNewPrice(e.target.value)}
            placeholder="قیمت"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          />
          <div className="flex gap-2">
            <input
              required
              type="number"
              min={0}
              value={newStock}
              onChange={(e) => setNewStock(e.target.value)}
              className="w-20 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button type="submit" className="flex-1 rounded-xl bg-emerald-600 px-3 py-2 text-sm font-bold text-white">
              ثبت
            </button>
          </div>
        </form>
      )}

      {tab === "desk" ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:col-span-8">
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جستجو با نام یا SKU..."
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <div className="flex gap-1.5">
                {[
                  { id: "all", label: "همه" },
                  { id: "in_stock", label: "موجود" },
                  { id: "low_stock", label: "کم‌موجود" },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilterMode(item.id as typeof filterMode)}
                    className={`rounded-xl px-3 py-2 text-xs font-bold ${
                      filterMode === item.id
                        ? "bg-teal-600 text-white"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {filteredProducts.map((p) => {
                const stock = toNum(p.stock);
                const price = getPrice(p);
                const qty = toNum(cart[p.id]);
                return (
                  <div
                    key={p.id}
                    className="sp-card-enter flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white/95 p-4 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg active:scale-[0.99] dark:border-slate-800 dark:bg-slate-900 sm:p-5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold dark:text-white">{p.name}</h3>
                        <p className="font-mono text-xs text-slate-400">{p.sku}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProduct(p);
                          setEditPrice(String(price));
                          setDeltaInput("10");
                          setDeltaNote("");
                        }}
                        className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        مدیریت
                      </button>
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                      <div>
                        <p className="text-base font-extrabold dark:text-white">
                          {price.toLocaleString()} <span className="text-xs font-normal text-slate-400">تومان</span>
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">موجودی: {stock}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyProductId === p.id}
                          onClick={() => adjustStock(p.id, 10, "شارژ سریع +10")}
                          className="rounded-xl bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                        >
                          +10
                        </button>
                        <button
                          type="button"
                          onClick={() => setQty(p, qty - 1)}
                          disabled={qty === 0}
                          className="h-8 w-8 rounded-xl border border-slate-200 font-bold disabled:opacity-30 dark:border-slate-700"
                        >
                          -
                        </button>
                        <span className="w-6 text-center text-sm font-extrabold">{qty}</span>
                        <button
                          type="button"
                          onClick={() => setQty(p, qty + 1)}
                          disabled={qty >= stock}
                          className="h-8 w-8 rounded-xl bg-teal-600 font-bold text-white disabled:opacity-30"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <aside className="lg:sticky lg:top-24 lg:col-span-4">
            <div className="sp-card-enter rounded-3xl border border-slate-200 bg-white/95 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                <h2 className="font-extrabold dark:text-white">سبد سفارش</h2>
                <span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-700 dark:bg-teal-950/70 dark:text-teal-300">
                  {totalCartQty} عدد
                </span>
              </div>

              <ul className="divide-y divide-slate-100 py-2 dark:divide-slate-800">
                {cartEntries.map(({ product, qty, unitPrice, lineTotal }) => (
                  <li key={product.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <p className="font-bold dark:text-slate-100">{product.name}</p>
                      <p className="text-xs text-slate-400">
                        {qty} × {unitPrice.toLocaleString()}
                      </p>
                    </div>
                    <span className="font-extrabold dark:text-white">{lineTotal.toLocaleString()}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-3 space-y-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/80">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500 dark:text-slate-300">جمع سفارش‌ها</span>
                  <span className="text-lg font-extrabold text-teal-700 dark:text-teal-300">
                    {totalCartAmount.toLocaleString()} تومان
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleSubmitOrder}
                  disabled={cartEntries.length === 0 || submitting}
                  className="w-full rounded-2xl bg-slate-900 py-3 text-sm font-bold text-white transition hover:bg-slate-800 disabled:opacity-40 dark:bg-teal-600 dark:hover:bg-teal-700"
                >
                  {submitting ? "در حال ثبت اتمی..." : "ثبت نهایی سفارش"}
                </button>
              </div>
            </div>
          </aside>
        </div>
      ) : tab === "orders" ? (
        <div className="space-y-4">
          <input
            value={orderSearch}
            onChange={(e) => setOrderSearch(e.target.value)}
            placeholder="جستجو بر اساس شماره سفارش، نام کالا یا SKU..."
            className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-900 dark:text-white"
          />
          {filteredOrders.map((order) => (
            <div
              key={order.id}
              className="sp-card-enter rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <div>
                  <span className="font-extrabold dark:text-white">سفارش #{order.id}</span>
                  <span className="mr-3 text-xs text-slate-400">
                    {new Date(order.created_at).toLocaleString("fa-IR")}
                  </span>
                </div>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                  {toNum(order.total_amount).toLocaleString()} تومان
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {order.items.map((item) => (
                  <span
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                  >
                    {item.product_name} × {item.qty}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-right text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
              <tr>
                <th className="px-4 py-3">کالا</th>
                <th className="px-4 py-3">نوع</th>
                <th className="px-4 py-3">تغییر</th>
                <th className="px-4 py-3">توضیح</th>
                <th className="px-4 py-3">زمان</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {initialMovements.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3 font-bold dark:text-white">
                    {m.product_name} <span className="font-mono text-xs text-slate-400">({m.sku})</span>
                  </td>
                  <td className="px-4 py-3">{m.kind_label}</td>
                  <td className={`px-4 py-3 font-mono font-bold ${m.delta > 0 ? "text-emerald-600" : "text-rose-600"}`}>
                    {m.delta > 0 ? `+${m.delta}` : m.delta}
                  </td>
                  <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{m.note}</td>
                  <td className="px-4 py-3 text-xs text-slate-400">
                    {new Date(m.created_at).toLocaleString("fa-IR")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* مودال مدیریت قیمت و دلتای دلخواه */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold dark:text-white">مدیریت «{editingProduct.name}»</h3>
              <button type="button" onClick={() => setEditingProduct(null)} className="text-xs text-slate-400">
                بستن
              </button>
            </div>

            <form onSubmit={handleSavePrice} className="space-y-2">
              <label className="block text-xs text-slate-500">قیمت جدید (تومان)</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={0}
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button type="submit" className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white">
                  ذخیره قیمت
                </button>
              </div>
            </form>

            <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <label className="block text-xs text-slate-500">تغییر موجودی دلخواه (مثلاً 25 یا -3)</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={deltaInput}
                  onChange={(e) => setDeltaInput(e.target.value)}
                  className="w-28 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <input
                  value={deltaNote}
                  onChange={(e) => setDeltaNote(e.target.value)}
                  placeholder="علت (اختیاری)"
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    const d = Number(deltaInput);
                    if (!Number.isFinite(d) || d === 0) return;
                    adjustStock(editingProduct.id, d, deltaNote || undefined);
                    setEditingProduct(null);
                  }}
                  className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white dark:bg-emerald-600"
                >
                  اعمال
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}