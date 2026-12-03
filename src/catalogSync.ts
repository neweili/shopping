import type { CategoryId, Product } from "./types";

const categoryIds = new Set<CategoryId>([
  "digital",
  "appliance",
  "beauty",
  "fashion",
  "food",
  "home",
  "sports",
  "pet",
  "mother",
  "books",
]);

export type RemoteCatalogProduct = Partial<Product> &
  Pick<Product, "id" | "name" | "category" | "price">;

type CatalogFeedPayload = {
  version?: string;
  updatedAt?: string;
  source?: string;
  products: RemoteCatalogProduct[];
};

export type CatalogSyncResult = {
  products: Product[];
  version: string;
  source: string;
  remoteCount: number;
};

export function getCatalogSyncConfig() {
  const rawInterval = Number(import.meta.env.VITE_CATALOG_SYNC_INTERVAL_MS ?? 30000);
  return {
    url: String(import.meta.env.VITE_CATALOG_FEED_URL ?? "").trim(),
    intervalMs: Number.isFinite(rawInterval)
      ? Math.max(5000, rawInterval)
      : 30000,
  };
}

function normalizeRemoteProduct(
  remote: RemoteCatalogProduct,
  existing: Product | undefined,
): Product | null {
  if (
    !remote.id ||
    !remote.name ||
    !remote.category ||
    !categoryIds.has(remote.category) ||
    !Number.isFinite(Number(remote.price))
  ) {
    return null;
  }

  const price = Number(remote.price);
  const originalPrice = Number(remote.originalPrice);

  return {
    id: String(remote.id),
    name: String(remote.name),
    brand: String(remote.brand ?? existing?.brand ?? "授权商品"),
    subtitle: String(remote.subtitle ?? existing?.subtitle ?? "实时同步商品"),
    category: remote.category,
    price,
    originalPrice:
      Number.isFinite(originalPrice) && originalPrice >= price
        ? originalPrice
        : existing?.originalPrice ?? Math.ceil(price * 1.2),
    rating: Number(remote.rating ?? existing?.rating ?? 4.7),
    reviews: Number(remote.reviews ?? existing?.reviews ?? 0),
    stock: Math.max(0, Number(remote.stock ?? existing?.stock ?? 0)),
    visual: String(remote.visual ?? existing?.visual ?? "📦"),
    imageUrl: remote.imageUrl
      ? String(remote.imageUrl)
      : existing?.imageUrl,
    accent: String(remote.accent ?? existing?.accent ?? "#5e6a70"),
    soft: String(remote.soft ?? existing?.soft ?? "#edf1f2"),
    tag: String(remote.tag ?? existing?.tag ?? "实时同步"),
    description: String(
      remote.description ??
        existing?.description ??
        "来自授权商品数据源的模拟展示商品。",
    ),
    keywords: Array.isArray(remote.keywords)
      ? remote.keywords.map(String)
      : existing?.keywords ?? ["实时同步", "模拟商品"],
    specs:
      Array.isArray(remote.specs) && remote.specs.length
        ? remote.specs.map(String)
        : existing?.specs ?? ["标准规格"],
  };
}

export async function fetchCatalogSnapshot(
  url: string,
  currentProducts: Product[],
  signal?: AbortSignal,
): Promise<CatalogSyncResult> {
  const response = await fetch(url, {
    cache: "no-store",
    signal,
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error(`商品数据同步失败：HTTP ${response.status}`);
  }

  const payload = (await response.json()) as CatalogFeedPayload;
  if (!payload || !Array.isArray(payload.products)) {
    throw new Error("商品数据格式错误：products 必须是数组");
  }

  const merged = new Map(currentProducts.map((product) => [product.id, product]));
  let remoteCount = 0;

  payload.products.forEach((remote) => {
    const normalized = normalizeRemoteProduct(remote, merged.get(String(remote.id)));
    if (!normalized) return;
    merged.set(normalized.id, normalized);
    remoteCount += 1;
  });

  return {
    products: [...merged.values()],
    version: String(payload.version ?? payload.updatedAt ?? Date.now()),
    source: String(payload.source ?? "授权商品数据源"),
    remoteCount,
  };
}
