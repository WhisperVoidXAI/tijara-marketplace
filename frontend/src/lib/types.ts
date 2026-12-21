export type Role = "admin" | "vendor" | "customer";
export type Fulfilment = "on_hold" | "pending" | "processing" | "shipped" | "delivered" | "cancelled";
export type PaymentMethod = "card" | "cliq" | "cod";

export interface User {
  id: number; name: string; email: string; phone: string | null; city: string | null;
  role: Role; active: boolean; created_at: string; store_id: number | null; spend?: number;
}

export interface Category {
  id: number; slug: string; parent_id: number | null; name_en: string; name_ar: string; icon: string;
  commission_rate: number; count?: number; children?: Category[];
}

export interface StoreRef { id: number; slug: string; name_en: string; name_ar: string }

export interface Store extends StoreRef {
  tagline_en: string; tagline_ar: string; city: string; color: string; banner: string | null;
  status: "pending" | "approved" | "suspended"; shipping_fee: number; free_shipping_over: number | null;
  ships_in_days: number; created_at: string;
  products?: number; sold?: number; rating?: number; reviews?: number; on_time_rate?: number | null; since?: string;
  gmv?: number; orders?: number; owner?: { name: string; email: string };
}

export interface ProductCard {
  id: number; title_en: string; title_ar: string; brand: string; price: number; compare_at: number | null;
  discount_pct: number | null; image: string | null; image_alt: string | null; rating_avg: number; rating_count: number;
  sold_count: number; in_stock: boolean; low_stock: boolean; store: StoreRef; category_id: number;
  free_shipping: boolean; default_variant_id: number | null; variant_count: number;
}

export interface Variant { id: number; sku: string; options: Record<string, string>; label: string; price_delta: number; price: number; stock: number }

export interface ProductDetail extends Omit<ProductCard, "store"> {
  sku: string; description_en: string; description_ar: string; images: string[]; attributes: Record<string, string>;
  tags: string[]; status: string; views: number; variants: Variant[]; axes: Record<string, string[]>;
  category: Category; parent_category: Category | null; store: Store; delivery_by: string; created_at: string;
}

export interface Chip { key: string; value: string | number; label_en: string; label_ar: string }

export interface SearchResponse {
  items: ProductCard[]; total: number; page: number; pages: number; sort: string; corrected: string | null;
  query: { text: string; min_price: number | null; max_price: number | null; min_rating: number | null; color: string | null; chips: Chip[] } | null;
  facets: {
    categories: (Category & { count: number })[];
    brands: { name: string; count: number }[];
    stores: { slug: string; name_en: string; name_ar: string; count: number }[];
    price: { min: number; max: number };
    ratings: { min: number; count: number }[];
    on_sale: number; free_shipping: number;
  };
}

export interface Aspect { aspect: string; label_en: string; label_ar: string; mentions: number; positive_share: number }
export interface ReviewSummary {
  count: number; average: number; histogram: Record<string, number>; positive_share: number; negative_share: number;
  pros: Aspect[]; cons: Aspect[]; summary_en: string; summary_ar: string;
}
export interface Review {
  id: number; product_id: number; user_name: string; rating: number; title: string; body: string; language: string;
  sentiment: number; aspects: Record<string, number>; helpful: number; reply: string | null; verified: boolean; created_at: string;
  product?: { id: number; title_en: string; title_ar: string; image: string | null };
}

export interface QuoteLine {
  variant_id: number; product_id: number; title_en: string; title_ar: string; variant_label: string;
  options: Record<string, string>; image: string | null; unit_price: number; compare_at: number | null;
  quantity: number; line_total: number; available: number; issue: "unavailable" | "out_of_stock" | "limited" | null;
}
export interface Quote {
  stores: {
    store: StoreRef & { ships_in_days: number }; lines: QuoteLine[]; subtotal: number; shipping: number; discount: number;
    free_shipping_gap: number | null; free_shipping_over: number | null; total: number;
  }[];
  subtotal: number; shipping: number; discount: number; total: number; count: number;
  coupon: { code: string; store_id: number | null } | null; coupon_error: string | null; issues: string[];
}

export interface OrderItem {
  id: number; product_id: number; variant_id: number; title: string; title_ar: string; variant_label: string;
  image: string | null; unit_price: number; quantity: number; line_total: number; refund_amount: number;
  returnable: boolean; return: { id: number; status: string; reason: string; amount: number } | null;
  reviewable: boolean; review_id: number | null;
}
export interface OrderEvent { status: string; note: string | null; created_at: string }
export interface StoreOrder {
  id: number; order_id: number; number: string; status: Fulfilment; store: StoreRef; subtotal: number; shipping: number;
  discount: number; total: number; carrier: string | null; tracking_number: string | null; created_at: string;
  shipped_at: string | null; delivered_at: string | null; items: OrderItem[]; events: OrderEvent[]; cancellable: boolean;
  // vendor view
  store_discount?: number; platform_discount?: number; commission?: number; net?: number;
  customer?: { name: string; city: string }; address?: Address; payment_method?: PaymentMethod; payment_status?: string; units?: number;
}
export interface Address { name: string; phone: string; city: string; area: string; street: string; notes?: string | null }
export interface Order {
  id: number; number: string; status: Fulfilment; payment_method: PaymentMethod; payment_status: string;
  coupon_code: string | null; subtotal: number; shipping: number; discount: number; total: number; refunded: number;
  address: Address; created_at: string; items_count: number; images: (string | null)[]; store_orders: StoreOrder[];
  risk?: { score: number; reasons: { points: number; en: string; ar: string }[] };
  customer?: { id: number; name: string; email: string; since: string };
}

export interface Notification { id: number; kind: string; title: string; body: string; link: string | null; read: boolean; created_at: string }

export interface Balance { available: number; pending: number; in_transit: number; refunds: number; paid_out: number; requested: number; lifetime_net: number }

export interface InventoryRow {
  product_id: number; title_en: string; title_ar: string; image: string | null; sku: string; stock: number;
  variants: { id: number; label: string; stock: number }[]; history: number[]; forecast: number[]; daily_rate: number;
  days_of_cover: number | null; stockout_date: string | null; reorder_qty: number; trend: "up" | "down" | "flat";
  mape: number | null; status: "out" | "critical" | "low" | "ok";
}

export interface VendorProduct extends ProductCard {
  sku: string; status: "draft" | "active" | "archived"; stock: number; views: number; variants: Variant[]; updated_at: string;
  description_en?: string; description_ar?: string; images?: string[]; attributes?: Record<string, string>; tags?: string[];
}

export interface Coupon {
  id: number; code: string; store_id: number | null; store_name: string | null; kind: "percent" | "fixed"; value: number;
  min_subtotal: number; max_discount: number | null; usage_limit: number | null; used_count: number; ends_at: string | null;
  active: boolean; created_at: string;
}
