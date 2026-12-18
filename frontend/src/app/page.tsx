import { SiteFooter } from "./components/SiteFooter";
import { SiteHeader } from "./components/SiteHeader";
import { StockPulseWorkspace } from "./components/StockPulseWorkspace";
import type { Order, Product, StockMovement } from "./types";

export const instant = false;

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

async function getInitialData(): Promise<{
  products: Product[];
  orders: Order[];
  movements: StockMovement[];
}> {
  const [productsRes, ordersRes, movementsRes] = await Promise.all([
    fetch(`${BASE_URL}/api/products/`, { cache: "no-store" }),
    fetch(`${BASE_URL}/api/orders/`, { cache: "no-store" }),
    fetch(`${BASE_URL}/api/movements/`, { cache: "no-store" }),
  ]);

  if (!productsRes.ok || !ordersRes.ok || !movementsRes.ok) {
    throw new Error("خطا در دریافت اطلاعات اولیه از سرور Django");
  }

  const [products, orders, movements] = await Promise.all([
    productsRes.json(),
    ordersRes.json(),
    movementsRes.json(),
  ]);

  return { products, orders, movements };
}

export default async function HomePage() {
  const { products, orders, movements } = await getInitialData();

  return (
    <div className="flex min-h-screen w-full flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 2xl:max-w-[1800px]">
        <StockPulseWorkspace
          initialProducts={products}
          initialOrders={orders}
          initialMovements={movements}
        />
      </main>
      <SiteFooter />
    </div>
  );
}