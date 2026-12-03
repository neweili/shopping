export type CategoryId =
  | "digital"
  | "appliance"
  | "beauty"
  | "fashion"
  | "food"
  | "home"
  | "sports"
  | "pet"
  | "mother"
  | "books";

export type Product = {
  id: string;
  name: string;
  brand: string;
  subtitle: string;
  category: CategoryId;
  price: number;
  originalPrice: number;
  rating: number;
  reviews: number;
  stock: number;
  visual: string;
  imageUrl?: string;
  accent: string;
  soft: string;
  tag: string;
  description: string;
  keywords: string[];
  specs: string[];
};

export type CartEntry = {
  productId: string;
  quantity: number;
  selected: boolean;
};

export type Address = {
  id: string;
  name: string;
  phone: string;
  region: string;
  detail: string;
  label: string;
  isDemo: boolean;
};

export type DeliveryMethod = "standard" | "next" | "evening" | "pickup";

export type OrderItem = {
  productId: string;
  name: string;
  visual: string;
  accent: string;
  soft: string;
  price: number;
  quantity: number;
};

export type SimOrder = {
  id: string;
  orderNo: string;
  trackingNo: string;
  items: OrderItem[];
  total: number;
  address: Address;
  deliveryMethod: DeliveryMethod;
  deliverySlot: string;
  deliveryNote: string;
  createdAt: number;
  confirmedAt?: number;
};

export type Page =
  | "home"
  | "new"
  | "discover"
  | "search"
  | "category"
  | "product"
  | "cart"
  | "checkout"
  | "payment"
  | "orders"
  | "order"
  | "profile";

export type SortMode = "relevance" | "priceAsc" | "priceDesc";

export type JdSearchProduct = {
  source: "jd_union";
  id: string;
  skuId: string;
  name: string;
  brand: string;
  category: CategoryId;
  price: number;
  originalPrice: number;
  rating: number;
  reviews: number;
  shopName: string;
  imageUrl: string;
  url: string;
  coupon: {
    discount?: number;
    quato?: number;
    link?: string;
  } | null;
  sales: number;
};

export type JdSearchResponse = {
  source: "jd_union";
  sourceLabel: string;
  query: {
    keyword: string;
    pageIndex: number;
    pageSize: number;
  };
  fetchedAt: string;
  cached: boolean;
  products: JdSearchProduct[];
};
