export type Product = {
  id: number;
  name: string;
  sku: string;
  price?: number | string;
  unit_price?: number | string;
  stock: number;
  is_active?: boolean;
  updated_at?: string;
};

export type OrderItem = {
  id: number;
  product: number;
  product_name: string;
  sku: string;
  qty: number;
  unit_price: number | string;
};

export type Order = {
  id: number;
  created_at: string;
  total_amount: number | string;
  idempotency_key?: string | null;
  items: OrderItem[];
};

export type StockMovement = {
  id: number;
  product: number;
  product_name: string;
  sku: string;
  kind: "IN" | "OUT" | "ADJUST";
  kind_label: string;
  delta: number;
  note: string;
  order: number | null;
  created_at: string;
};