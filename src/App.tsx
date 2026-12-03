import {
  ArrowLeft,
  BadgeCheck,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  Clock3,
  Compass,
  ExternalLink,
  Flame,
  Gift,
  Heart,
  Home,
  LayoutGrid,
  MapPin,
  MessageCircle,
  Minus,
  Package,
  PackageCheck,
  Pencil,
  Plus,
  RotateCcw,
  ScanLine,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Star,
  Store,
  Ticket,
  Timer,
  Trash2,
  Truck,
  UserRound,
  WalletCards,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  categories,
  deliveryMethods,
  demoAddress,
  hotSearches,
  products,
} from "./data";
import { fetchCatalogSnapshot, getCatalogSyncConfig } from "./catalogSync";
import type {
  Address,
  CartEntry,
  CategoryId,
  DeliveryMethod,
  JdSearchProduct,
  JdSearchResponse,
  Page,
  Product,
  SimOrder,
  SortMode,
} from "./types";

const STORAGE_KEYS = {
  cart: "nigou.cart.v1",
  favorites: "nigou.favorites.v1",
  orders: "nigou.orders.v1",
  address: "nigou.address.v1",
  balance: "nigou.balance.v1",
};

const catalogSyncConfig = getCatalogSyncConfig();

const stageDefinitions = [
  { offset: 0, status: "待发货", title: "商家已接单", detail: "订单已完成模拟支付，商家正在准备商品" },
  { offset: 6, status: "已揽收", title: "包裹已揽收", detail: "拟达速运已揽收模拟包裹" },
  { offset: 16, status: "运输中", title: "运输中", detail: "模拟包裹已到达上海浦东分拨中心" },
  { offset: 28, status: "派送中", title: "派送中", detail: "模拟配送员正在派送，请留意站内消息" },
  { offset: 40, status: "已送达", title: "已送达", detail: "模拟包裹已完成数字签收" },
] as const;

const money = (value: number) =>
  new Intl.NumberFormat("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

const compactNumber = (value: number) =>
  value >= 10000 ? `${(value / 10000).toFixed(1)}万` : String(value);

const formatTime = (timestamp: number) =>
  new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(timestamp);

function useStoredState<T>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = window.localStorage.getItem(key);
      return stored ? (JSON.parse(stored) as T) : initialValue;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    window.localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue] as const;
}

function getStageIndex(order: SimOrder, now: number) {
  if (order.confirmedAt) return stageDefinitions.length - 1;
  const elapsed = Math.max(0, Math.floor((now - order.createdAt) / 1000));
  let index = 0;
  stageDefinitions.forEach((stage, stageIndex) => {
    if (elapsed >= stage.offset) index = stageIndex;
  });
  return index;
}

function getOrderStatus(order: SimOrder, now: number) {
  return order.confirmedAt ? "已完成" : stageDefinitions[getStageIndex(order, now)].status;
}

function ProductArt({
  product,
  className = "",
}: {
  product: Pick<Product, "visual" | "imageUrl" | "accent" | "soft" | "brand">;
  className?: string;
}) {
  const [imageUnavailable, setImageUnavailable] = useState(false);

  useEffect(() => {
    setImageUnavailable(false);
  }, [product.imageUrl]);

  return (
    <div
      className={`product-art ${className}`}
      style={
        {
          "--art-accent": product.accent,
          "--art-soft": product.soft,
        } as React.CSSProperties
      }
    >
      <span className="art-orbit" />
      <span className="art-glow" />
      {product.imageUrl && !imageUnavailable ? (
        <img
          className="art-image"
          src={product.imageUrl}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImageUnavailable(true)}
        />
      ) : (
        <span className="art-emoji" aria-hidden="true">
          {product.visual}
        </span>
      )}
      <span className="art-brand">{product.brand}</span>
    </div>
  );
}

function ProductCard({
  product,
  onOpen,
  onAdd,
  favorite,
  onFavorite,
}: {
  product: Product;
  onOpen: () => void;
  onAdd: () => void;
  favorite: boolean;
  onFavorite: () => void;
}) {
  return (
    <article className="product-card">
      <button className="product-open" onClick={onOpen} aria-label={`查看${product.name}`}>
        <ProductArt product={product} />
      </button>
      <div className="product-card-body">
        <button className="product-info-open" onClick={onOpen}>
          <span className="product-tag">{product.tag}</span>
          <h3>{product.name}</h3>
          <p className="product-subtitle">{product.subtitle}</p>
          <div className="product-rating">
            <Star size={13} fill="currentColor" />
            <span>{product.rating}</span>
            <span className="muted">{compactNumber(product.reviews)} 条体验评价</span>
          </div>
        </button>
        <div className="product-price-row">
          <div>
            <span className="yen">¥</span>
            <strong>{money(product.price)}</strong>
            <del>¥{money(product.originalPrice)}</del>
          </div>
          <button className="mini-add" aria-label="加入购物车" onClick={onAdd}>
            <Plus size={17} />
          </button>
        </div>
      </div>
      <button
        className={`favorite-button ${favorite ? "active" : ""}`}
        onClick={onFavorite}
        aria-label={favorite ? "取消收藏" : "收藏商品"}
      >
        <Heart size={17} fill={favorite ? "currentColor" : "none"} />
      </button>
    </article>
  );
}

function JdProductCard({
  product,
  onSimulate,
}: {
  product: JdSearchProduct;
  onSimulate: () => void;
}) {
  return (
    <article className="jd-live-card">
      <a
        className="jd-live-image"
        href={product.url || undefined}
        target="_blank"
        rel="noreferrer"
        aria-label={`去京东查看${product.name}`}
      >
        {product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={(event) => {
              event.currentTarget.style.display = "none";
              event.currentTarget.parentElement?.classList.add("image-missing");
            }}
          />
        ) : (
          <span>京东同款</span>
        )}
        <small>京东联盟</small>
      </a>
      <div className="jd-live-card-body">
        <h3>{product.name}</h3>
        <div className="jd-live-meta">
          <span>{product.shopName || "京东商家"}</span>
          <span>★ {product.rating.toFixed(1)}</span>
        </div>
        {product.coupon?.discount && (
          <span className="jd-coupon">券 ¥{product.coupon.discount}</span>
        )}
        <div className="jd-live-price">
          <span>¥</span>
          <strong>{money(product.price)}</strong>
          {product.originalPrice > product.price && <del>¥{money(product.originalPrice)}</del>}
        </div>
        <div className="jd-live-actions">
          <button onClick={onSimulate}>模拟加购</button>
          <a href={product.url || undefined} target="_blank" rel="noreferrer">
            京东查看 <ExternalLink size={12} />
          </a>
        </div>
      </div>
    </article>
  );
}

function SimulationBanner({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`simulation-banner ${compact ? "compact" : ""}`}>
      <ShieldCheck size={compact ? 15 : 17} />
      <span>
        <strong>全流程模拟</strong>
        {!compact && " · 不扣真实款项，不产生真实商品交付"}
      </span>
    </div>
  );
}

function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState<Page>("home");
  const [previousPage, setPreviousPage] = useState<Page>("home");
  const [activeProductId, setActiveProductId] = useState<string | null>(null);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchCategory, setSearchCategory] = useState<CategoryId | "all">("all");
  const [sortMode, setSortMode] = useState<SortMode>("relevance");
  const [homeVisibleCount, setHomeVisibleCount] = useState(24);
  const [searchVisibleCount, setSearchVisibleCount] = useState(20);
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>("digital");
  const [selectedSpec, setSelectedSpec] = useState(0);
  const [addressOpen, setAddressOpen] = useState(false);
  const [addressDraft, setAddressDraft] = useState<Address>({
    ...demoAddress,
    isDemo: false,
  });
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>("standard");
  const [deliverySlot, setDeliverySlot] = useState("今天 18:30 前");
  const [deliveryNote, setDeliveryNote] = useState("");
  const [toast, setToast] = useState("");
  const [now, setNow] = useState(Date.now());
  const [catalogProducts, setCatalogProducts] = useState<Product[]>(products);
  const [catalogSyncStatus, setCatalogSyncStatus] = useState<
    "demo" | "syncing" | "live" | "error"
  >(catalogSyncConfig.url ? "syncing" : "demo");
  const [catalogSyncMessage, setCatalogSyncMessage] = useState(
    catalogSyncConfig.url
      ? "正在连接授权商品数据源"
      : "当前使用本地演示目录，配置 Feed 后可实时同步",
  );
  const [lastCatalogSyncAt, setLastCatalogSyncAt] = useState<number | null>(null);
  const [jdProducts, setJdProducts] = useState<JdSearchProduct[]>([]);
  const [jdSearchStatus, setJdSearchStatus] = useState<
    "idle" | "loading" | "ready" | "unconfigured" | "error"
  >("idle");
  const [jdSearchMessage, setJdSearchMessage] = useState("");
  const [jdFetchedAt, setJdFetchedAt] = useState<number | null>(null);
  const [jdRefreshKey, setJdRefreshKey] = useState(0);
  const catalogProductsRef = useRef<Product[]>(products);

  const [cart, setCart] = useStoredState<CartEntry[]>(STORAGE_KEYS.cart, []);
  const [favorites, setFavorites] = useStoredState<string[]>(STORAGE_KEYS.favorites, []);
  const [orders, setOrders] = useStoredState<SimOrder[]>(STORAGE_KEYS.orders, []);
  const [address, setAddress] = useStoredState<Address | null>(STORAGE_KEYS.address, null);
  const [balance, setBalance] = useStoredState<number>(STORAGE_KEYS.balance, 8888);
  const [buyNowEntry, setBuyNowEntry] = useState<CartEntry | null>(null);

  useEffect(() => {
    catalogProductsRef.current = catalogProducts;
  }, [catalogProducts]);

  async function syncCatalogNow() {
    if (!catalogSyncConfig.url) {
      setCatalogSyncStatus("demo");
      setCatalogSyncMessage("当前使用本地演示目录，配置 Feed 后可实时同步");
      return;
    }

    setCatalogSyncStatus("syncing");
    setCatalogSyncMessage("正在同步商品、价格、库存和图片");
    try {
      const result = await fetchCatalogSnapshot(
        catalogSyncConfig.url,
        catalogProductsRef.current,
      );
      setCatalogProducts(result.products);
      setCatalogSyncStatus("live");
      setLastCatalogSyncAt(Date.now());
      setCatalogSyncMessage(
        `${result.source} · 已同步 ${result.remoteCount} 条 · 版本 ${result.version}`,
      );
    } catch (error) {
      setCatalogSyncStatus("error");
      setCatalogSyncMessage(
        error instanceof Error ? error.message : "商品数据同步失败",
      );
    }
  }

  useEffect(() => {
    if (!catalogSyncConfig.url) return;
    void syncCatalogNow();
    const timer = window.setInterval(() => {
      void syncCatalogNow();
    }, catalogSyncConfig.intervalMs);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [page, activeProductId, activeOrderId]);

  useEffect(() => {
    setSearchVisibleCount(20);
  }, [searchQuery, searchCategory, sortMode]);

  useEffect(() => {
    const keyword = searchQuery.trim();
    if (page !== "search" || !keyword) {
      setJdProducts([]);
      setJdSearchStatus("idle");
      setJdSearchMessage("");
      setJdFetchedAt(null);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setJdSearchStatus("loading");
      setJdSearchMessage("正在通过京东联盟开放平台查询同款商品");
      try {
        const response = await fetch(
          `/api/jd/search?q=${encodeURIComponent(keyword)}&pageIndex=1&pageSize=20`,
          { signal: controller.signal, headers: { Accept: "application/json" } },
        );
        const payload = (await response.json()) as
          | JdSearchResponse
          | { code?: string; message?: string };

        if (!response.ok || !("products" in payload)) {
          const code = "code" in payload ? payload.code : "";
          const message =
            "message" in payload && payload.message
              ? payload.message
              : "京东联盟查询失败";
          setJdProducts([]);
          setJdSearchStatus(code === "JD_UNION_NOT_CONFIGURED" ? "unconfigured" : "error");
          setJdSearchMessage(message);
          return;
        }

        setJdProducts(payload.products);
        setJdSearchStatus("ready");
        setJdFetchedAt(Date.parse(payload.fetchedAt));
        setJdSearchMessage(
          payload.products.length
            ? `京东联盟返回 ${payload.products.length} 件同款商品`
            : "京东联盟没有返回相关商品",
        );
      } catch (error) {
        if (controller.signal.aborted) return;
        setJdProducts([]);
        setJdSearchStatus("error");
        setJdSearchMessage(
          error instanceof Error ? error.message : "京东联盟查询失败",
        );
      }
    }, 420);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [jdRefreshKey, page, searchQuery]);

  const productMap = useMemo(
    () => new Map(catalogProducts.map((product) => [product.id, product])),
    [catalogProducts],
  );

  const activeProduct = activeProductId ? productMap.get(activeProductId) : undefined;
  const activeOrder = orders.find((order) => order.id === activeOrderId);
  const cartCount = cart.reduce((sum, entry) => sum + entry.quantity, 0);

  const searchResults = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const tokens = query.split(/\s+/).filter(Boolean);
    let result = catalogProducts.filter((product) => {
      if (searchCategory !== "all" && product.category !== searchCategory) return false;
      if (!tokens.length) return true;
      const haystack = [
        product.name,
        product.brand,
        product.subtitle,
        product.description,
        product.tag,
        ...product.keywords,
        ...product.specs,
      ]
        .join(" ")
        .toLowerCase();
      return tokens.every((token) => haystack.includes(token));
    });

    if (sortMode === "priceAsc") result = [...result].sort((a, b) => a.price - b.price);
    if (sortMode === "priceDesc") result = [...result].sort((a, b) => b.price - a.price);
    return result;
  }, [catalogProducts, searchCategory, searchQuery, sortMode]);

  const categoryProducts = catalogProducts.filter(
    (product) => product.category === selectedCategory,
  );
  const selectedCart = cart.filter((entry) => entry.selected);
  const checkoutEntries = buyNowEntry ? [buyNowEntry] : selectedCart;
  const checkoutItems = checkoutEntries
    .map((entry) => {
      const product = productMap.get(entry.productId);
      return product
        ? {
            product,
            quantity: entry.quantity,
            subtotal: product.price * entry.quantity,
          }
        : null;
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
  const checkoutSubtotal = checkoutItems.reduce((sum, item) => sum + item.subtotal, 0);
  const deliveryMethodInfo =
    deliveryMethods.find((method) => method.id === deliveryMethod) ?? deliveryMethods[0];
  const couponEligible = checkoutSubtotal >= 299;
  const couponDiscount = couponEligible ? 30 : 0;
  const checkoutTotal = Math.max(
    0,
    checkoutSubtotal - couponDiscount + deliveryMethodInfo.cost,
  );

  function navigate(nextPage: Page) {
    if (nextPage !== page) setPreviousPage(page);
    setPage(nextPage);
  }

  function openProduct(productId: string) {
    setPreviousPage(page);
    setActiveProductId(productId);
    setSelectedSpec(0);
    setPage("product");
  }

  function openOrder(orderId: string) {
    setPreviousPage(page);
    setActiveOrderId(orderId);
    setPage("order");
  }

  function goBack() {
    if (page === "product" && previousPage) {
      setPage(previousPage);
      return;
    }
    if (page === "order") {
      setPage("orders");
      return;
    }
    if (page === "payment") {
      setPage("checkout");
      return;
    }
    if (page === "checkout") {
      setBuyNowEntry(null);
      setPage("cart");
      return;
    }
    setPage("home");
  }

  function addToCart(productId: string, quantity = 1, quiet = false) {
    setCart((current) => {
      const found = current.find((entry) => entry.productId === productId);
      if (found) {
        return current.map((entry) =>
          entry.productId === productId
            ? {
                ...entry,
                quantity: Math.min(
                  entry.quantity + quantity,
                  productMap.get(productId)?.stock ?? entry.quantity + quantity,
                ),
                selected: true,
              }
            : entry,
        );
      }
      return [...current, { productId, quantity, selected: true }];
    });
    if (!quiet) setToast("已加入购物车 · 这笔操作不会产生真实购买");
  }

  function addJdProductToSimulation(product: JdSearchProduct) {
    const converted: Product = {
      id: product.id,
      name: product.name,
      brand: product.brand || product.shopName || "京东联盟",
      subtitle: `${product.shopName || "京东商家"} · 京东联盟同步`,
      category: product.category,
      price: product.price,
      originalPrice: product.originalPrice,
      rating: product.rating,
      reviews: product.reviews,
      stock: 99,
      visual: "🛍️",
      imageUrl: product.imageUrl,
      accent: "#b92a20",
      soft: "#fff0ed",
      tag: "京东同款",
      description:
        "商品信息来自京东联盟开放平台，仅用于模拟购物体验。前往京东可查看商品详情和真实交易信息。",
      keywords: [product.name, product.brand, product.shopName, "京东同款"],
      specs: ["以京东商品规格为准"],
    };

    setCatalogProducts((current) =>
      current.some((item) => item.id === product.id)
        ? current
        : [...current, converted],
    );
    setCart((current) => {
      const existing = current.find((entry) => entry.productId === product.id);
      if (existing) {
        return current.map((entry) =>
          entry.productId === product.id
            ? { ...entry, quantity: entry.quantity + 1, selected: true }
            : entry,
        );
      }
      return [
        ...current,
        { productId: product.id, quantity: 1, selected: true },
      ];
    });
    setToast("已将京东同款加入模拟购物车 · 不会在京东下单");
  }

  function updateQuantity(productId: string, delta: number) {
    setCart((current) =>
      current
        .map((entry) => {
          if (entry.productId !== productId) return entry;
          const stock = productMap.get(productId)?.stock ?? 99;
          return {
            ...entry,
            quantity: Math.min(stock, Math.max(0, entry.quantity + delta)),
          };
        })
        .filter((entry) => entry.quantity > 0),
    );
  }

  function toggleFavorite(productId: string) {
    setFavorites((current) =>
      current.includes(productId)
        ? current.filter((id) => id !== productId)
        : [...current, productId],
    );
  }

  function runSearch(value: string, category: CategoryId | "all" = "all") {
    setSearchQuery(value);
    setSearchCategory(category);
    setSortMode("relevance");
    navigate("search");
  }

  function startCheckout(buyNowProduct?: Product) {
    if (buyNowProduct) {
      setBuyNowEntry({ productId: buyNowProduct.id, quantity: 1, selected: true });
    } else {
      setBuyNowEntry(null);
    }
    if (!address) setAddress({ ...demoAddress });
    navigate("checkout");
  }

  function openAddressEditor() {
    setAddressDraft(address ?? { ...demoAddress, isDemo: false });
    setAddressOpen(true);
  }

  function saveAddress() {
    if (
      !addressDraft.name.trim() ||
      !addressDraft.phone.trim() ||
      !addressDraft.region.trim() ||
      !addressDraft.detail.trim()
    ) {
      setToast("请补全收货人、联系方式、地区和详细地址");
      return;
    }
    setAddress(addressDraft);
    setAddressOpen(false);
    setToast("配送信息已保存 · 仅用于模拟展示");
  }

  function confirmPayment() {
    if (!address || !checkoutItems.length) return;
    if (balance < checkoutTotal) {
      setToast("体验余额不足，可在“我的”中重置体验数据");
      return;
    }

    const createdAt = Date.now();
    const order: SimOrder = {
      id: crypto.randomUUID(),
      orderNo: `SIM${createdAt.toString().slice(-10)}`,
      trackingNo: `ND${createdAt.toString().slice(-12)}`,
      items: checkoutItems.map(({ product, quantity }) => ({
        productId: product.id,
        name: product.name,
        visual: product.visual,
        accent: product.accent,
        soft: product.soft,
        price: product.price,
        quantity,
      })),
      total: checkoutTotal,
      address,
      deliveryMethod,
      deliverySlot,
      deliveryNote,
      createdAt,
    };

    setOrders((current) => [order, ...current]);
    setBalance((current) => Number((current - checkoutTotal).toFixed(2)));
    if (buyNowEntry) {
      setBuyNowEntry(null);
    } else {
      setCart((current) => current.filter((entry) => !entry.selected));
    }
    setActiveOrderId(order.id);
    setPage("order");
    setNow(createdAt);
    setToast("模拟支付成功 · 不会发生真实扣款或交付");
  }

  function confirmReceipt() {
    if (!activeOrder) return;
    setOrders((current) =>
      current.map((order) =>
        order.id === activeOrder.id ? { ...order, confirmedAt: Date.now() } : order,
      ),
    );
    setToast("已确认模拟收货，谢谢你完成这次购物体验");
  }

  function createDemoOrder() {
    const product = catalogProducts[0];
    const createdAt = Date.now();
    const order: SimOrder = {
      id: crypto.randomUUID(),
      orderNo: `SIM${createdAt.toString().slice(-10)}`,
      trackingNo: `ND${createdAt.toString().slice(-12)}`,
      items: [
        {
          productId: product.id,
          name: product.name,
          visual: product.visual,
          accent: product.accent,
          soft: product.soft,
          price: product.price,
          quantity: 1,
        },
      ],
      total: product.price,
      address: { ...demoAddress },
      deliveryMethod: "standard",
      deliverySlot: "今天 18:30 前",
      deliveryNote: "请放前台",
      createdAt,
    };
    setOrders((current) => [order, ...current]);
    setNow(createdAt);
    openOrder(order.id);
    setToast("演示订单已创建，物流正在加速推进");
  }

  function resetExperience() {
    setCart([]);
    setOrders([]);
    setFavorites([]);
    setAddress(null);
    setBalance(8888);
    setBuyNowEntry(null);
    setActiveOrderId(null);
    setActiveProductId(null);
    setPage("home");
    setToast("体验数据已重置");
  }

  function renderHome() {
    const featured = catalogProducts.filter((product) =>
      [2, 5, 15, 19, 24, 29, 33, 38].includes(Number(product.id.slice(1))),
    );
    const syncTitle = {
      demo: "本地演示目录",
      syncing: "正在同步商品",
      live: "实时同步已开启",
      error: "商品同步异常",
    }[catalogSyncStatus];
    return (
      <main className="jd-home page-shell">
        <header className="jd-home-header">
          <div className="jd-header-top">
            <button
              className="jd-location"
              aria-label="切换模拟收货地区，当前为上海浦东"
              onClick={() => setToast("收货地区仅用于模拟展示")}
            >
              <MapPin size={14} />
              上海浦东
              <ChevronDown size={13} />
            </button>
            <div className="jd-header-actions">
              <button aria-label="消息" onClick={() => setToast("暂无新消息")}>
                <Bell size={18} />
              </button>
              <button aria-label="扫码" onClick={() => setToast("扫码功能仅作模拟展示")}>
                <ScanLine size={18} />
              </button>
            </div>
          </div>
          <div className="jd-header-main">
            <button className="jd-brand" onClick={() => navigate("home")} aria-label="拟购首页">
              <span>拟</span>
              <b>拟购</b>
            </button>
            <button className="jd-search" onClick={() => navigate("search")}>
              <Search size={18} />
              <span>Aster 降噪耳机</span>
              <b>搜索</b>
            </button>
            <button className="jd-cart-entry" onClick={() => navigate("cart")} aria-label="购物车">
              <ShoppingBag size={21} />
              {cartCount > 0 && <em>{cartCount}</em>}
              <span>购物车</span>
            </button>
          </div>
          <nav className="jd-quick-nav" aria-label="首页快捷导航">
            <button className="active">推荐</button>
            {categories.slice(0, 5).map((category) => (
              <button
                key={category.id}
                onClick={() => {
                  setSelectedCategory(category.id);
                  navigate("category");
                }}
              >
                {category.name}
              </button>
            ))}
            <button onClick={() => navigate("search")}>全部</button>
          </nav>
        </header>

        <section className="jd-category-grid" aria-label="商品分类">
          {categories.map((category) => (
            <button
              key={category.id}
              onClick={() => {
                setSelectedCategory(category.id);
                navigate("category");
              }}
            >
              <span style={{ background: category.tint }}>{category.icon}</span>
              <b>{category.name}</b>
            </button>
          ))}
          <button onClick={() => navigate("search")}>
            <span style={{ background: "#f2f2f2" }}>＋</span>
            <b>全部</b>
          </button>
        </section>

        <SimulationBanner compact />

        <div className={`catalog-sync-bar ${catalogSyncStatus}`} aria-live="polite">
          <span className="catalog-sync-icon">
            <RotateCcw
              size={15}
              className={catalogSyncStatus === "syncing" ? "spinning" : ""}
            />
          </span>
          <div>
            <b>{syncTitle}</b>
            <span>{catalogSyncMessage}</span>
          </div>
          {lastCatalogSyncAt && (
            <small>{formatTime(lastCatalogSyncAt)}</small>
          )}
          <button
            onClick={() => {
              if (!catalogSyncConfig.url) {
                setToast("请先在 .env 中配置有授权的商品 Feed 地址");
                return;
              }
              void syncCatalogNow();
            }}
            disabled={catalogSyncStatus === "syncing"}
          >
            {catalogSyncStatus === "syncing" ? "同步中" : "立即同步"}
          </button>
        </div>

        <section className="jd-hero-banner">
          <div className="jd-hero-copy">
            <span>拟购超级体验日</span>
            <h1>好物先体验<br />心动再决定</h1>
            <p>全流程模拟购物 · 不产生真实交付</p>
            <button onClick={() => runSearch("")}>
              立即逛逛 <ChevronRight size={15} />
            </button>
          </div>
          <div className="jd-hero-products" aria-hidden="true">
            <span>🎧</span>
            <span>☕</span>
            <span>📱</span>
            <div>
              <b>今日精选</b>
              <small>{catalogProducts.length} 件好物</small>
            </div>
          </div>
        </section>

        <section className="jd-service-strip">
          <div><ShieldCheck size={17} /><b>模拟自营</b><span>体验有保障</span></div>
          <div><Truck size={17} /><b>极速模拟</b><span>40 秒送达</span></div>
          <div><RotateCcw size={17} /><b>模拟售后</b><span>流程可追踪</span></div>
        </section>

        <section className="jd-flash-section">
          <div className="jd-section-header">
            <div className="jd-flash-title">
              <Flame size={20} fill="currentColor" />
              <strong>拟购秒杀</strong>
              <span>限时模拟价</span>
            </div>
            <div className="jd-countdown">
              <Timer size={14} />
              <b>02</b><i>:</i><b>16</b><i>:</i><b>48</b>
            </div>
            <button onClick={() => runSearch("")}>更多 <ChevronRight size={14} /></button>
          </div>
          <div className="jd-flash-scroll">
            {featured.slice(0, 5).map((product) => (
              <button key={product.id} className="jd-flash-item" onClick={() => openProduct(product.id)}>
                <ProductArt product={product} />
                <span>¥{money(product.price)}</span>
                <small>模拟热度 {Math.min(99, Math.max(12, product.stock))}%</small>
              </button>
            ))}
          </div>
        </section>

        <section className="jd-promo-grid">
          <button onClick={() => runSearch("咖啡豆")}>
            <span>午后咖啡计划</span>
            <b>咖啡器具低至 ¥89</b>
            <small>模拟好物 · 即刻体验</small>
            <em>☕</em>
          </button>
          <button onClick={() => runSearch("宠物")}>
            <span>毛孩子生活节</span>
            <b>陪伴好物精选</b>
            <small>猫粮 · 宠物窝 · 饮水机</small>
            <em>🐾</em>
          </button>
        </section>

        <section className="jd-recommend-section">
          <div className="jd-recommend-title">
            <span />
            <h2>为你推荐</h2>
            <small>基于浏览与收藏的模拟推荐</small>
            <span />
          </div>
          <div className="product-grid">
            {catalogProducts.slice(0, homeVisibleCount).map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onOpen={() => openProduct(product.id)}
                onAdd={() => addToCart(product.id)}
                favorite={favorites.includes(product.id)}
                onFavorite={() => toggleFavorite(product.id)}
              />
            ))}
          </div>
          {homeVisibleCount < catalogProducts.length && (
            <button
              className="load-more-button"
              onClick={() => setHomeVisibleCount((count) => count + 24)}
            >
              加载更多商品 <ChevronDown size={16} />
            </button>
          )}
        </section>
      </main>
    );
  }

  function renderSearch() {
    return (
      <main className="page-shell inner-page">
        <div className="inner-header">
          <button className="icon-button" onClick={goBack} aria-label="返回">
            <ArrowLeft size={21} />
          </button>
          <form
            className="search-field"
            onSubmit={(event) => {
              event.preventDefault();
              setSortMode("relevance");
            }}
          >
            <Search size={18} />
            <input
              autoFocus
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="搜商品、品牌、型号或规格"
            />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery("")} aria-label="清除搜索">
                <X size={17} />
              </button>
            )}
          </form>
          <button className="text-button" onClick={() => setSortMode("relevance")}>
            搜索
          </button>
        </div>

        {!searchQuery && (
          <section className="search-suggestions">
            <div className="section-heading compact-heading">
              <h2>大家都在搜</h2>
              <span>原创演示目录</span>
            </div>
            <div className="search-chip-wrap">
              {hotSearches.map((term, index) => (
                <button key={term} className={index < 3 ? "hot" : ""} onClick={() => setSearchQuery(term)}>
                  {term}
                </button>
              ))}
            </div>
          </section>
        )}

        <div className="filter-bar">
          <div className="category-filter-scroll">
            <button
              className={searchCategory === "all" ? "active" : ""}
              onClick={() => setSearchCategory("all")}
            >
              全部
            </button>
            {categories.map((category) => (
              <button
                key={category.id}
                className={searchCategory === category.id ? "active" : ""}
                onClick={() => setSearchCategory(category.id)}
              >
                {category.name}
              </button>
            ))}
          </div>
          <button className="filter-trigger" onClick={() => setToast("更多筛选将在下一版开放")}>
            <SlidersHorizontal size={16} />
            筛选
          </button>
        </div>

        <div className="result-meta">
          <div>
            <strong>{searchQuery ? `“${searchQuery}”` : "全部商品"}</strong>
            <span>
              拟购模拟 {searchResults.length} 件
              {jdSearchStatus === "ready" && ` · 京东联盟 ${jdProducts.length} 件`}
            </span>
          </div>
          <div className="sort-switch">
            <button className={sortMode === "relevance" ? "active" : ""} onClick={() => setSortMode("relevance")}>
              综合
            </button>
            <button
              className={sortMode === "priceAsc" ? "active" : ""}
              onClick={() => setSortMode(sortMode === "priceAsc" ? "priceDesc" : "priceAsc")}
            >
              价格 {sortMode === "priceAsc" ? "↑" : sortMode === "priceDesc" ? "↓" : ""}
            </button>
          </div>
        </div>

        {searchQuery && (
          <section className="jd-live-results">
            <div className="jd-live-results-header">
              <div>
                <span>JD UNION OPEN API</span>
                <h2>京东同款实时结果</h2>
                <p>{jdSearchMessage || "输入关键词后通过京东联盟官方接口查询"}</p>
              </div>
              <button
                aria-label="重新查询京东联盟商品"
                disabled={jdSearchStatus === "loading"}
                onClick={() => setJdRefreshKey((key) => key + 1)}
              >
                <RotateCcw
                  size={16}
                  className={jdSearchStatus === "loading" ? "spinning" : ""}
                />
                {jdSearchStatus === "loading" ? "查询中" : "刷新"}
              </button>
            </div>

            {jdSearchStatus === "loading" && (
              <div className="jd-live-skeleton">
                <span />
                <span />
                <span />
                <span />
              </div>
            )}

            {jdSearchStatus === "unconfigured" && (
              <div className="jd-live-state warning">
                <ShieldCheck size={22} />
                <div>
                  <b>京东联盟接口尚未配置</b>
                  <p>
                    请在 `.env.local` 设置 JD_UNION_APP_KEY、JD_UNION_APP_SECRET
                    和所需访问令牌，然后重启开发服务。
                  </p>
                </div>
              </div>
            )}

            {jdSearchStatus === "error" && (
              <div className="jd-live-state error">
                <CircleHelp size={22} />
                <div>
                  <b>京东同款查询失败</b>
                  <p>{jdSearchMessage}</p>
                </div>
              </div>
            )}

            {jdSearchStatus === "ready" && jdProducts.length > 0 && (
              <>
                <div className="jd-live-meta-line">
                  <span>来源：京东联盟开放平台</span>
                  <span>{jdFetchedAt ? formatTime(jdFetchedAt) : "刚刚更新"}</span>
                </div>
                <div className="jd-live-grid">
                  {jdProducts.map((product) => (
                    <JdProductCard
                      key={product.id}
                      product={product}
                      onSimulate={() => addJdProductToSimulation(product)}
                    />
                  ))}
                </div>
              </>
            )}
          </section>
        )}

        <div className="catalog-note">
          <ShieldCheck size={14} />
          以下为拟购本地目录；京东同款以京东联盟接口返回为准
        </div>

        {searchResults.length ? (
          <div className="product-grid search-grid">
            {searchResults.slice(0, searchVisibleCount).map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onOpen={() => openProduct(product.id)}
                onAdd={() => addToCart(product.id)}
                favorite={favorites.includes(product.id)}
                onFavorite={() => toggleFavorite(product.id)}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Search size={30} />}
            title="暂时没有找到相关商品"
            description="试试更短的关键词，或换一个商品分类。"
            action={
              <button
                className="primary-button compact-button"
                onClick={() => {
                  setSearchQuery("");
                  setSearchCategory("all");
                }}
              >
                查看全部商品
              </button>
            }
          />
        )}
        {searchResults.length > searchVisibleCount && (
          <button
            className="load-more-button"
            onClick={() => setSearchVisibleCount((count) => count + 20)}
          >
            加载更多商品 <ChevronDown size={16} />
          </button>
        )}
      </main>
    );
  }

  function renderCategory() {
    return (
      <main className="page-shell inner-page category-page">
        <div className="inner-header">
          <button className="icon-button" onClick={goBack} aria-label="返回">
            <ArrowLeft size={21} />
          </button>
          <button className="search-field category-search" onClick={() => navigate("search")}>
            <Search size={18} />
            <span>搜索商品、品牌、型号</span>
          </button>
          <button
            className="icon-button"
            aria-label="打开商品筛选"
            onClick={() => setToast("分类筛选将在下一版开放")}
          >
            <SlidersHorizontal size={20} />
          </button>
        </div>
        <div className="category-layout">
          <aside className="category-sidebar">
            {categories.map((category) => (
              <button
                key={category.id}
                className={selectedCategory === category.id ? "active" : ""}
                onClick={() => setSelectedCategory(category.id)}
              >
                <span>{category.icon}</span>
                {category.name}
              </button>
            ))}
          </aside>
          <section className="category-content">
            <div className="category-hero">
              <div>
                <span>CATEGORY / {selectedCategory.toUpperCase()}</span>
                <h1>{categories.find((category) => category.id === selectedCategory)?.name}</h1>
                <p>共 {categoryProducts.length} 件演示商品，库存均为模拟</p>
              </div>
              <span className="category-hero-icon">
                {categories.find((category) => category.id === selectedCategory)?.icon}
              </span>
            </div>
            <div className="product-grid">
              {categoryProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onOpen={() => openProduct(product.id)}
                  onAdd={() => addToCart(product.id)}
                  favorite={favorites.includes(product.id)}
                  onFavorite={() => toggleFavorite(product.id)}
                />
              ))}
            </div>
          </section>
        </div>
      </main>
    );
  }

  function renderNewProducts() {
    const newProducts = [...catalogProducts]
      .sort((a, b) => b.reviews - a.reviews)
      .slice(0, 16);
    return (
      <main className="page-shell inner-page jd-subpage">
        <div className="inner-header simple-header">
          <h1>新品首发</h1>
          <button
            className="icon-button"
            aria-label="新品消息"
            onClick={() => setToast("新品消息均为模拟内容")}
          >
            <Bell size={20} />
          </button>
        </div>
        <SimulationBanner compact />
        <section className="jd-subpage-banner new-banner">
          <div>
            <span>NEW ARRIVAL</span>
            <h2>本周新品上架</h2>
            <p>每天都有新体验，但不产生真实发货</p>
          </div>
          <Sparkles size={52} strokeWidth={1.2} />
        </section>
        <div className="category-filter-scroll jd-page-filters">
          {categories.map((category) => (
            <button
              key={category.id}
              onClick={() => {
                setSelectedCategory(category.id);
                navigate("category");
              }}
            >
              {category.name}
            </button>
          ))}
        </div>
        <div className="jd-recommend-title">
          <span />
          <h2>新品推荐</h2>
          <small>共 {newProducts.length} 件模拟新品</small>
          <span />
        </div>
        <div className="product-grid">
          {newProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onOpen={() => openProduct(product.id)}
              onAdd={() => addToCart(product.id)}
              favorite={favorites.includes(product.id)}
              onFavorite={() => toggleFavorite(product.id)}
            />
          ))}
        </div>
      </main>
    );
  }

  function renderDiscover() {
    return (
      <main className="page-shell inner-page jd-subpage discover-page">
        <div className="inner-header simple-header">
          <h1>逛逛</h1>
          <button className="icon-button" aria-label="搜索商品" onClick={() => navigate("search")}>
            <Search size={20} />
          </button>
        </div>
        <SimulationBanner compact />
        <section className="discover-lead">
          <span><Compass size={16} /> DISCOVER</span>
          <h2>看看大家最近<br />把什么放进了购物车</h2>
          <p>内容与商品均为模拟展示，请享受浏览本身。</p>
          <div>
            <span># 通勤好物</span>
            <span># 居家焕新</span>
            <span># 毛孩子生活</span>
          </div>
        </section>
        <div className="discover-feed">
          {catalogProducts.slice(1, 11).map((product, index) => (
            <article key={product.id} className="discover-card">
              <button onClick={() => openProduct(product.id)}>
                <ProductArt product={product} className="discover-art" />
                <span className="discover-number">{String(index + 1).padStart(2, "0")}</span>
                <div className="discover-card-copy">
                  <small>{product.tag} · 模拟种草</small>
                  <h3>{product.name}</h3>
                  <p>{product.description}</p>
                  <div>
                    <b>¥{money(product.price)}</b>
                    <span>去看看 <ChevronRight size={14} /></span>
                  </div>
                </div>
              </button>
            </article>
          ))}
        </div>
      </main>
    );
  }

  function renderProduct() {
    if (!activeProduct) return null;
    const category = categories.find((item) => item.id === activeProduct.category);
    return (
      <main className="product-page">
        <header className="product-page-header">
          <button className="icon-button glass" onClick={goBack} aria-label="返回">
            <ArrowLeft size={21} />
          </button>
          <div className="product-header-pills">
            <button
              className="icon-button glass"
              aria-label={favorites.includes(activeProduct.id) ? "取消收藏商品" : "收藏商品"}
              onClick={() => toggleFavorite(activeProduct.id)}
            >
              <Heart
                size={20}
                fill={favorites.includes(activeProduct.id) ? "currentColor" : "none"}
              />
            </button>
            <button
              className="icon-button glass"
              aria-label="分享商品"
              onClick={() => setToast("分享功能仅作模拟展示")}
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </header>

        <div className="product-detail-layout">
          <section className="product-gallery">
            <ProductArt product={activeProduct} className="large" />
            <div className="gallery-thumbs">
              <ProductArt product={activeProduct} />
              <div className="gallery-detail-card">
                <Sparkles size={24} />
                <span>原创演示素材</span>
              </div>
              <div className="gallery-detail-card">
                <Package size={24} />
                <span>不会真实发货</span>
              </div>
            </div>
          </section>

          <section className="product-info">
            <div className="product-breadcrumb">
              <span>{category?.name}</span>
              <ChevronRight size={13} />
              <span>{activeProduct.brand}</span>
            </div>
            <span className="product-tag large-tag">{activeProduct.tag}</span>
            <h1>{activeProduct.name}</h1>
            <p className="product-lead">{activeProduct.subtitle}</p>

            <div className="detail-price-panel">
              <div>
                <span className="detail-yen">¥</span>
                <strong>{money(activeProduct.price)}</strong>
                <del>¥{money(activeProduct.originalPrice)}</del>
              </div>
              <span>模拟到手价</span>
            </div>

            <div className="sim-stock-row">
              <ShieldCheck size={16} />
              <span>模拟库存 {activeProduct.stock} 件 · 风险库存以本次演示为准</span>
            </div>

            <button className="coupon-row" onClick={() => setToast("优惠券已自动领取到体验账户")}>
              <div>
                <span>体验券</span>
                <b>满 299 减 30</b>
              </div>
              <span>领取 <ChevronRight size={14} /></span>
            </button>

            <div className="delivery-preview">
              <div className="detail-label">配送</div>
              <div>
                <b>上海浦东</b>
                <p>标准模拟配送 · 预计今天 18:30 前送达</p>
                <span>配送信息仅在页面内模拟，不触发真实配送</span>
              </div>
            </div>

            <div className="spec-section">
              <div className="detail-label">规格</div>
              <div className="spec-options">
                {activeProduct.specs.map((spec, index) => (
                  <button
                    key={spec}
                    className={selectedSpec === index ? "active" : ""}
                    onClick={() => setSelectedSpec(index)}
                  >
                    {spec}
                    {selectedSpec === index && <Check size={13} />}
                  </button>
                ))}
              </div>
            </div>

            <div className="seller-card">
              <div className="seller-avatar">{activeProduct.brand.slice(0, 1)}</div>
              <div>
                <strong>{activeProduct.brand} 模拟旗舰店</strong>
                <span><BadgeCheck size={13} /> 原创演示店铺 · 4.9 服务分</span>
              </div>
              <button onClick={() => setToast("店铺关注功能仅作模拟展示")}>关注</button>
            </div>

            <div className="detail-facts">
              <div>
                <Star size={18} fill="currentColor" />
                <b>{activeProduct.rating}</b>
                <span>体验评分</span>
              </div>
              <div>
                <MessageCircle size={18} />
                <b>{compactNumber(activeProduct.reviews)}</b>
                <span>体验评价</span>
              </div>
              <div>
                <Truck size={18} />
                <b>40 秒</b>
                <span>模拟送达</span>
              </div>
            </div>
          </section>
        </div>

        <section className="product-description">
          <div>
            <span className="section-kicker">DETAILS</span>
            <h2>关于这件商品</h2>
            <p>{activeProduct.description}</p>
          </div>
          <div className="detail-spec-grid">
            <div><span>商品分类</span><b>{category?.name}</b></div>
            <div><span>品牌</span><b>{activeProduct.brand}</b></div>
            <div><span>当前规格</span><b>{activeProduct.specs[selectedSpec]}</b></div>
            <div><span>库存类型</span><b>模拟库存</b></div>
          </div>
        </section>

        <section className="review-preview">
          <div className="section-heading">
            <div>
              <span className="section-kicker">EXPERIENCE NOTES</span>
              <h2>体验评价</h2>
            </div>
            <span>共 {compactNumber(activeProduct.reviews)} 条</span>
          </div>
          <div className="review-card">
            <div className="review-avatar">M</div>
            <div>
              <strong>Momo</strong>
              <div className="review-stars">★★★★★</div>
              <p>“放在购物车里看了三天，今天终于认真体验了一次下单流程。”</p>
            </div>
          </div>
          <div className="review-card">
            <div className="review-avatar green">Y</div>
            <div>
              <strong>一只椰子</strong>
              <div className="review-stars">★★★★★</div>
              <p>“物流推进节奏很清楚，送达后还有一份消费复盘，体验完整。”</p>
            </div>
          </div>
        </section>

        <div className="product-action-bar">
          <button className="cart-shortcut" onClick={() => navigate("cart")}>
            <ShoppingBag size={20} />
            <span>购物车</span>
            {cartCount > 0 && <em>{cartCount}</em>}
          </button>
          <button className="secondary-action" onClick={() => addToCart(activeProduct.id)}>
            加入购物车
          </button>
          <button className="primary-action" onClick={() => startCheckout(activeProduct)}>
            立即购买
          </button>
        </div>
      </main>
    );
  }

  function renderCart() {
    return (
      <main className="page-shell inner-page cart-page">
        <div className="inner-header simple-header">
          <button className="icon-button" onClick={() => navigate("home")} aria-label="返回">
            <ArrowLeft size={21} />
          </button>
          <h1>购物车 <span>{cartCount}</span></h1>
          <button className="text-button" onClick={() => setToast("价格与库存为模拟数据")}>
            管理
          </button>
        </div>

        <SimulationBanner compact />

        {cart.length ? (
          <>
            <div className="cart-shop-header">
              <button
                className="check-circle"
                onClick={() =>
                  setCart((current) => {
                    const allSelected = current.every((entry) => entry.selected);
                    return current.map((entry) => ({ ...entry, selected: !allSelected }));
                  })
                }
                aria-label="全选"
              >
                {cart.every((entry) => entry.selected) && <Check size={13} />}
              </button>
              <Store size={17} />
              <strong>拟购自营 · 模拟商品</strong>
              <ChevronRight size={15} />
            </div>
            <div className="cart-list">
              {cart.map((entry) => {
                const product = productMap.get(entry.productId);
                if (!product) return null;
                return (
                  <article className="cart-item" key={entry.productId}>
                    <button
                      className={`check-circle ${entry.selected ? "active" : ""}`}
                      onClick={() =>
                        setCart((current) =>
                          current.map((item) =>
                            item.productId === entry.productId
                              ? { ...item, selected: !item.selected }
                              : item,
                          ),
                        )
                      }
                    >
                      {entry.selected && <Check size={13} />}
                    </button>
                    <button
                      aria-label={`查看${product.name}`}
                      onClick={() => openProduct(product.id)}
                    >
                      <ProductArt product={product} className="cart-art" />
                    </button>
                    <div className="cart-item-info">
                      <button onClick={() => openProduct(product.id)}>
                        <h3>{product.name}</h3>
                      </button>
                      <span>{product.specs[0]}</span>
                      <small>库存模拟 · 不支持真实交付</small>
                      <div className="cart-item-bottom">
                        <div>
                          <span className="yen">¥</span>
                          <strong>{money(product.price)}</strong>
                        </div>
                        <div className="quantity-control">
                          <button
                            aria-label="减少商品数量"
                            onClick={() => updateQuantity(product.id, -1)}
                          >
                            <Minus size={14} />
                          </button>
                          <span>{entry.quantity}</span>
                          <button
                            aria-label="增加商品数量"
                            onClick={() => updateQuantity(product.id, 1)}
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                    <button
                      className="delete-button"
                      onClick={() =>
                        setCart((current) =>
                          current.filter((item) => item.productId !== entry.productId),
                        )
                      }
                      aria-label="删除商品"
                    >
                      <Trash2 size={16} />
                    </button>
                  </article>
                );
              })}
            </div>
            <div className="cart-summary-card">
              <div>
                <span>已选 {selectedCart.reduce((sum, entry) => sum + entry.quantity, 0)} 件商品</span>
                <strong>
                  合计 <em>¥{money(selectedCart.reduce((sum, entry) => {
                    const product = productMap.get(entry.productId);
                    return sum + (product?.price ?? 0) * entry.quantity;
                  }, 0))}</em>
                </strong>
              </div>
              <small>模拟优惠将在结算页计算</small>
            </div>
            <div className="cart-checkout-bar">
              <button
                className="check-all-button"
                onClick={() =>
                  setCart((current) => {
                    const allSelected = current.every((entry) => entry.selected);
                    return current.map((entry) => ({ ...entry, selected: !allSelected }));
                  })
                }
              >
                <span className={`check-circle ${cart.every((entry) => entry.selected) ? "active" : ""}`}>
                  {cart.every((entry) => entry.selected) && <Check size={13} />}
                </span>
                全选
              </button>
              <button
                className="checkout-button"
                disabled={!selectedCart.length}
                onClick={() => startCheckout()}
              >
                去结算 · {selectedCart.reduce((sum, entry) => sum + entry.quantity, 0)} 件
              </button>
            </div>
          </>
        ) : (
          <EmptyState
            icon={<ShoppingBag size={31} />}
            title="购物车还是空的"
            description="去挑一件喜欢的东西，感受完整的模拟购物流程。"
            action={
              <button className="primary-button compact-button" onClick={() => navigate("home")}>
                去逛逛
              </button>
            }
          />
        )}
      </main>
    );
  }

  function renderCheckout() {
    return (
      <main className="page-shell inner-page checkout-page">
        <div className="inner-header simple-header">
          <button className="icon-button" onClick={goBack} aria-label="返回">
            <ArrowLeft size={21} />
          </button>
          <h1>确认订单</h1>
          <span className="header-badge">模拟交易</span>
        </div>

        {checkoutItems.length ? (
          <>
            <button className="address-card" onClick={openAddressEditor}>
              <div className="address-icon"><MapPin size={20} /></div>
              <div>
                <div className="address-title">
                  <strong>{address?.name ?? "请选择配送信息"}</strong>
                  <span>{address?.phone ?? ""}</span>
                  {address?.isDemo && <em>演示地址</em>}
                </div>
                <p>
                  {address
                    ? `${address.region} ${address.detail}`
                    : "填写收货人、地址和派送偏好，仅用于页面模拟"}
                </p>
                <small>该信息不会发送给商家、快递公司或真实配送员</small>
              </div>
              <ChevronRight size={18} />
            </button>

            <section className="checkout-section">
              <div className="checkout-section-title">
                <Store size={17} />
                <strong>拟购自营 · 模拟商品</strong>
              </div>
              {checkoutItems.map(({ product, quantity }) => (
                <div className="checkout-product" key={product.id}>
                  <ProductArt product={product} className="checkout-art" />
                  <div>
                    <h3>{product.name}</h3>
                    <span>{product.specs[0]} · x{quantity}</span>
                    <small>模拟库存已锁定</small>
                  </div>
                  <strong>¥{money(product.price * quantity)}</strong>
                </div>
              ))}
            </section>

            <section className="checkout-section">
              <div className="checkout-section-title">
                <Truck size={17} />
                <strong>模拟配送方式</strong>
                <span>不会真实发货</span>
              </div>
              <div className="delivery-options">
                {deliveryMethods.map((method) => (
                  <button
                    key={method.id}
                    className={deliveryMethod === method.id ? "active" : ""}
                    onClick={() => {
                      setDeliveryMethod(method.id);
                      setDeliverySlot(method.eta);
                    }}
                  >
                    <span className="radio-dot">{deliveryMethod === method.id && <i />}</span>
                    <div>
                      <b>{method.name}</b>
                      <small>{method.subtitle}</small>
                    </div>
                    <strong>{method.cost ? `¥${method.cost}` : "免运费"}</strong>
                  </button>
                ))}
              </div>
            </section>

            <section className="checkout-section delivery-preferences">
              <div className="checkout-section-title">
                <Clock3 size={17} />
                <strong>送达时段</strong>
              </div>
              <div className="slot-options">
                {["今天 18:30 前", "今天 19:00-21:00", "明天 09:00 前"].map((slot) => (
                  <button
                    key={slot}
                    className={deliverySlot === slot ? "active" : ""}
                    onClick={() => setDeliverySlot(slot)}
                  >
                    {slot}
                  </button>
                ))}
              </div>
              <div className="preference-chips">
                {["放前台", "放门口", "送到手中", "站内通知"].map((preference) => (
                  <button
                    key={preference}
                    className={deliveryNote === preference ? "active" : ""}
                    onClick={() => setDeliveryNote(deliveryNote === preference ? "" : preference)}
                  >
                    {preference}
                  </button>
                ))}
              </div>
              <label className="note-field">
                <span>配送备注</span>
                <input
                  value={deliveryNote}
                  onChange={(event) => setDeliveryNote(event.target.value)}
                  placeholder="给模拟配送员留言，例如：请放前台"
                />
              </label>
            </section>

            <section className="checkout-section">
              <div className="checkout-section-title">
                <Ticket size={17} />
                <strong>优惠与体验资产</strong>
              </div>
              <div className="summary-line">
                <span>体验券</span>
                <span className="discount">
                  {couponEligible ? "已抵扣 · 满 299 减 30" : "未满足使用条件"}
                </span>
              </div>
              <div className="summary-line">
                <span>虚拟余额</span>
                <span>¥{money(balance)}</span>
              </div>
              <div className="summary-line">
                <span>商品金额</span>
                <span>¥{money(checkoutSubtotal)}</span>
              </div>
              <div className="summary-line">
                <span>体验券抵扣</span>
                <span className="discount">-¥{money(couponDiscount)}</span>
              </div>
              <div className="summary-line">
                <span>模拟运费</span>
                <span>{deliveryMethodInfo.cost ? `¥${money(deliveryMethodInfo.cost)}` : "免运费"}</span>
              </div>
              <div className="summary-line total">
                <span>应付虚拟金额</span>
                <strong>¥{money(checkoutTotal)}</strong>
              </div>
            </section>

            <label className="simulation-consent">
              <span className="check-circle active"><Check size={13} /></span>
              <span>我已知晓本订单为模拟交易，不会发生真实扣款、发货或配送</span>
            </label>

            <div className="checkout-action-bar">
              <div>
                <span>合计</span>
                <strong>¥{money(checkoutTotal)}</strong>
              </div>
              <button onClick={() => navigate("payment")}>提交模拟订单</button>
            </div>
          </>
        ) : (
          <EmptyState
            icon={<Package size={30} />}
            title="没有待结算商品"
            description="请先选择商品，再进入模拟结算。"
            action={
              <button className="primary-button compact-button" onClick={() => navigate("home")}>
                返回首页
              </button>
            }
          />
        )}
      </main>
    );
  }

  function renderPayment() {
    if (!checkoutItems.length) {
      return (
        <main className="page-shell inner-page payment-page">
          <EmptyState
            icon={<WalletCards size={30} />}
            title="没有待支付订单"
            description="请重新选择商品并提交模拟订单。"
            action={
              <button className="primary-button compact-button" onClick={() => navigate("home")}>
                返回首页
              </button>
            }
          />
        </main>
      );
    }

    return (
      <main className="payment-page">
        <header className="payment-page-header">
          <button className="icon-button glass" aria-label="返回确认订单" onClick={goBack}>
            <ArrowLeft size={21} />
          </button>
          <h1>拟购收银台</h1>
          <button
            className="icon-button glass"
            aria-label="支付帮助"
            onClick={() => setToast("这是模拟收银台，不会扣减真实资金")}
          >
            <CircleHelp size={20} />
          </button>
        </header>
        <section className="payment-page-amount">
          <span>待支付虚拟金额</span>
          <div><i>¥</i><strong>{money(checkoutTotal)}</strong></div>
          <p><ShieldCheck size={14} /> 不会从银行卡、微信或支付宝扣款</p>
        </section>
        <div className="payment-page-body">
          <section className="payment-order-card">
            <div>
              <Store size={17} />
              <strong>拟购自营 · 模拟订单</strong>
              <span>{checkoutItems.reduce((sum, item) => sum + item.quantity, 0)} 件</span>
            </div>
            <p>{checkoutItems.map((item) => item.product.name).join("、")}</p>
            <span>收货人：{address?.name ?? "未设置"} · {address?.region ?? "未设置"}</span>
          </section>

          <section className="payment-method-card">
            <div className="checkout-section-title">
              <WalletCards size={17} />
              <strong>选择支付方式</strong>
            </div>
            <button className="payment-method active">
              <span className="payment-method-icon"><WalletCards size={22} /></span>
              <div>
                <b>拟购体验余额</b>
                <small>可用 ¥{money(balance)} · 仅用于模拟交易</small>
              </div>
              <span className="radio-dot"><i /></span>
            </button>
            <button
              className="payment-method disabled"
              onClick={() => setToast("不提供真实支付方式")}
            >
              <span className="payment-method-icon neutral">¥</span>
              <div>
                <b>其他支付方式</b>
                <small>真实支付未开放，也不应用于模拟商品</small>
              </div>
              <ChevronRight size={17} />
            </button>
          </section>

          <section className="payment-detail-card">
            <div><span>商品金额</span><b>¥{money(checkoutSubtotal)}</b></div>
            <div><span>体验券抵扣</span><b className="discount">-¥{money(couponDiscount)}</b></div>
            <div><span>模拟运费</span><b>{deliveryMethodInfo.cost ? `¥${money(deliveryMethodInfo.cost)}` : "免运费"}</b></div>
            <div className="total"><span>应付虚拟金额</span><strong>¥{money(checkoutTotal)}</strong></div>
          </section>

          <div className="payment-boundary-note">
            <ShieldCheck size={18} />
            <p>本页面不会请求真实支付、不会扣款，也不会产生真实商品订单。</p>
          </div>
        </div>
        <div className="checkout-action-bar">
          <div>
            <span>体验余额支付</span>
            <strong>¥{money(checkoutTotal)}</strong>
          </div>
          <button onClick={confirmPayment}>确认模拟支付</button>
        </div>
      </main>
    );
  }

  function renderOrders() {
    const tabs = ["全部", "待发货", "运输中", "已送达"];
    return (
      <main className="page-shell inner-page orders-page">
        <div className="inner-header simple-header">
          <h1>我的订单</h1>
          <button
            className="icon-button"
            aria-label="查看订单消息"
            onClick={() => setToast("订单消息均为模拟通知")}
          >
            <Bell size={20} />
          </button>
        </div>
        <div className="order-tabs">
          {tabs.map((tab, index) => (
            <button className={index === 0 ? "active" : ""} key={tab}>
              {tab}
            </button>
          ))}
        </div>
        <SimulationBanner compact />

        {orders.length ? (
          <div className="order-list">
            {orders.map((order) => {
              const stageIndex = getStageIndex(order, now);
              const status = getOrderStatus(order, now);
              return (
                <article className="order-card" key={order.id}>
                  <button className="order-card-header" onClick={() => openOrder(order.id)}>
                    <div>
                      <span>拟购自营</span>
                      <small>{order.orderNo}</small>
                    </div>
                    <strong className={status === "已送达" ? "delivered" : ""}>{status}</strong>
                  </button>
                  <button className="order-products" onClick={() => openOrder(order.id)}>
                    {order.items.slice(0, 3).map((item) => (
                      <div
                        className="order-thumb"
                        key={item.productId}
                        style={{ background: item.soft, color: item.accent }}
                      >
                        {item.visual}
                      </div>
                    ))}
                    <div className="order-summary">
                      <span>共 {order.items.reduce((sum, item) => sum + item.quantity, 0)} 件</span>
                      <strong>¥{money(order.total)}</strong>
                    </div>
                  </button>
                  <div className="order-progress">
                    <div>
                      <span
                        style={{
                          width: `${Math.max(8, ((stageIndex + 1) / stageDefinitions.length) * 100)}%`,
                        }}
                      />
                    </div>
                    <small>{stageDefinitions[stageIndex].title} · {stageDefinitions[stageIndex].detail}</small>
                  </div>
                  <div className="order-actions">
                    <button onClick={() => openOrder(order.id)}>查看物流</button>
                    {stageIndex === stageDefinitions.length - 1 && !order.confirmedAt && (
                      <button
                        className="accent"
                        onClick={() =>
                          setOrders((current) =>
                            current.map((item) =>
                              item.id === order.id
                                ? { ...item, confirmedAt: Date.now() }
                                : item,
                            ),
                          )
                        }
                      >
                        确认收货
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={<ClipboardList size={31} />}
            title="还没有模拟订单"
            description="完成一次模拟下单，或者直接创建演示订单查看自动物流。"
            action={
              <div className="empty-actions">
                <button className="secondary-button compact-button" onClick={createDemoOrder}>
                  创建演示订单
                </button>
                <button className="primary-button compact-button" onClick={() => navigate("home")}>
                  去逛逛
                </button>
              </div>
            }
          />
        )}
      </main>
    );
  }

  function renderOrder() {
    if (!activeOrder) {
      return (
        <main className="page-shell inner-page">
          <EmptyState
            icon={<Package size={30} />}
            title="订单不存在"
            description="这笔模拟订单可能已经被清理。"
          />
        </main>
      );
    }
    const stageIndex = getStageIndex(activeOrder, now);
    const currentStage = stageDefinitions[stageIndex];
    const status = getOrderStatus(activeOrder, now);
    const method = deliveryMethods.find((item) => item.id === activeOrder.deliveryMethod);

    return (
      <main className="order-detail-page">
        <div className="order-detail-hero">
          <div className="inner-header simple-header light">
            <button className="icon-button glass" onClick={goBack} aria-label="返回">
              <ArrowLeft size={21} />
            </button>
            <h1>模拟物流</h1>
            <button
              className="icon-button glass"
              aria-label="打开模拟客服"
              onClick={() => setToast("客服为模拟入口")}
            >
              <CircleHelp size={20} />
            </button>
          </div>
          <div className="order-status-copy">
            <span><PackageCheck size={18} /> SIMULATED DELIVERY</span>
            <h2>{status}</h2>
            <p>{currentStage.detail}</p>
          </div>
          <div className="delivery-illustration" aria-hidden="true">
            <span className="delivery-orbit" />
            <Truck size={64} strokeWidth={1.25} />
          </div>
        </div>

        <div className="order-detail-body">
          <section className="tracking-card">
            <div className="tracking-header">
              <div>
                <span>拟达速运 · 模拟物流</span>
                <strong>运单号 {activeOrder.trackingNo}</strong>
              </div>
              <button onClick={() => setToast("运单号仅用于本平台模拟展示")}>复制</button>
            </div>
            <div className="courier-card">
              <div className="courier-avatar">拟</div>
              <div>
                <strong>模拟配送员 · 小达</strong>
                <span>服务评分 4.9 · 上海浦东模拟站</span>
              </div>
              <button onClick={() => setToast("已打开站内模拟对话，不会拨打电话")}>
                <MessageCircle size={17} />
                联系
              </button>
            </div>
            <div className="tracking-timeline">
              {[...stageDefinitions].reverse().map((stage, reverseIndex) => {
                const index = stageDefinitions.length - 1 - reverseIndex;
                const reached = index <= stageIndex;
                return (
                  <div className={`tracking-event ${reached ? "reached" : ""} ${index === stageIndex ? "current" : ""}`} key={stage.title}>
                    <div className="timeline-marker">{reached ? <Check size={12} /> : null}</div>
                    <div className="timeline-content">
                      <div>
                        <strong>{stage.title}</strong>
                        {index === stageIndex && <span>当前</span>}
                      </div>
                      <p>{stage.detail}</p>
                      <small>
                        {reached ? formatTime(activeOrder.createdAt + stage.offset * 1000) : "等待模拟推进"}
                      </small>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="simulation-speed-note">
              <Sparkles size={15} />
              加速演示中，完整模拟物流约需 40 秒；关闭页面后仍会按时间自动推进。
            </div>
          </section>

          <section className="delivery-info-card">
            <div className="checkout-section-title">
              <MapPin size={17} />
              <strong>模拟配送信息</strong>
              <span>不会真实配送</span>
            </div>
            <div className="delivery-recipient">
              <strong>{activeOrder.address.name}</strong>
              <span>{activeOrder.address.phone}</span>
              {activeOrder.address.isDemo && <em>演示地址</em>}
            </div>
            <p>{activeOrder.address.region} {activeOrder.address.detail}</p>
            <div className="delivery-meta-grid">
              <div><span>配送方式</span><b>{method?.name}</b></div>
              <div><span>期望时段</span><b>{activeOrder.deliverySlot}</b></div>
              <div><span>派送偏好</span><b>{activeOrder.deliveryNote || "站内通知"}</b></div>
              <div><span>签收方式</span><b>数字模拟签收</b></div>
            </div>
          </section>

          <section className="order-product-card">
            <div className="checkout-section-title">
              <Store size={17} />
              <strong>订单商品</strong>
              <span>{activeOrder.orderNo}</span>
            </div>
            {activeOrder.items.map((item) => (
              <div className="checkout-product" key={item.productId}>
                <div
                  className="order-product-art"
                  style={{ background: item.soft, color: item.accent }}
                >
                  {item.visual}
                </div>
                <div>
                  <h3>{item.name}</h3>
                  <span>模拟商品 · x{item.quantity}</span>
                </div>
                <strong>¥{money(item.price * item.quantity)}</strong>
              </div>
            ))}
            <div className="order-total-line">
              <span>实付虚拟金额</span>
              <strong>¥{money(activeOrder.total)}</strong>
            </div>
          </section>

          <div className="order-detail-actions">
            <button className="secondary-button" onClick={() => setToast("售后申请将在下一版开放")}>
              模拟售后
            </button>
            {stageIndex === stageDefinitions.length - 1 && !activeOrder.confirmedAt ? (
              <button className="primary-button" onClick={confirmReceipt}>
                确认模拟收货
              </button>
            ) : activeOrder.confirmedAt ? (
              <button className="primary-button" onClick={() => navigate("profile")}>
                查看消费复盘
              </button>
            ) : (
              <button
                className="primary-button progress-button"
                onClick={() => setNow(Date.now())}
              >
                物流推进中 {Math.min(100, Math.round(((stageIndex + 1) / 5) * 100))}%
              </button>
            )}
          </div>
        </div>
      </main>
    );
  }

  function renderProfile() {
    const completedSpend = orders
      .filter((order) => order.confirmedAt)
      .reduce((sum, order) => sum + order.total, 0);
    const totalSimSpend = orders.reduce((sum, order) => sum + order.total, 0);
    return (
      <main className="page-shell inner-page profile-page">
        <section className="profile-hero">
          <div className="profile-avatar">拟</div>
          <div>
            <span>WEEKEND BROWSER</span>
            <h1>林小拟</h1>
            <p>认真浏览，轻松决定。</p>
          </div>
          <button
            className="icon-button glass"
            aria-label="编辑个人资料"
            onClick={() => setToast("个人资料编辑将在下一版开放")}
          >
            <Pencil size={18} />
          </button>
        </section>

        <SimulationBanner compact />

        <section className="wallet-card">
          <div>
            <span>体验余额</span>
            <strong>¥{money(balance)}</strong>
            <small>仅用于模拟交易，不可充值或提现</small>
          </div>
          <WalletCards size={34} strokeWidth={1.4} />
        </section>

        <section className="profile-stats">
          <button onClick={() => navigate("orders")}><b>{orders.length}</b><span>全部订单</span></button>
          <button onClick={() => setToast("收藏商品功能已完成")}><b>{favorites.length}</b><span>收藏商品</span></button>
          <button onClick={() => setToast("体验券中心将在下一版开放")}><b>3</b><span>体验券</span></button>
          <button onClick={() => navigate("orders")}><b>{orders.filter((order) => !order.confirmedAt).length}</b><span>进行中</span></button>
        </section>

        <section className="insight-card">
          <div className="insight-card-header">
            <div>
              <span>消费复盘 · 最近体验</span>
              <h2>如果这些都是真实消费</h2>
            </div>
            <RotateCcw size={26} />
          </div>
          <div className="insight-amount">
            <span>模拟订单总额</span>
            <strong>¥{money(totalSimSpend)}</strong>
          </div>
          <div className="insight-bars">
            <div>
              <span>已完成体验</span>
              <div><i style={{ width: `${Math.min(100, (completedSpend / Math.max(totalSimSpend, 1)) * 100)}%` }} /></div>
              <b>¥{money(completedSpend)}</b>
            </div>
            <div>
              <span>正在履约</span>
              <div><i style={{ width: `${Math.min(100, ((totalSimSpend - completedSpend) / Math.max(totalSimSpend, 1)) * 100)}%` }} /></div>
              <b>¥{money(totalSimSpend - completedSpend)}</b>
            </div>
          </div>
          <p>这不是账单，也不是消费建议。它只记录你在这个模拟空间里的购物选择。</p>
        </section>

        <section className="profile-menu">
          <button onClick={() => openAddressEditor()}>
            <span><MapPin size={18} />配送信息</span>
            <small>{address ? `${address.region} ${address.detail}` : "未设置"}</small>
            <ChevronRight size={16} />
          </button>
          <button onClick={() => navigate("orders")}>
            <span><ClipboardList size={18} />我的订单</span>
            <small>{orders.length} 笔</small>
            <ChevronRight size={16} />
          </button>
          <button onClick={() => setToast("优惠券均为模拟权益，不可兑换真实商品")}>
            <span><Ticket size={18} />体验券与积分</span>
            <small>不可兑换真实权益</small>
            <ChevronRight size={16} />
          </button>
          <button onClick={() => navigate("search")}>
            <span><Heart size={18} />我的收藏</span>
            <small>{favorites.length} 件</small>
            <ChevronRight size={16} />
          </button>
          <button onClick={() => setToast("本平台商品、支付、配送、物流和售后均为模拟")}>
            <span><ShieldCheck size={18} />模拟购物说明</span>
            <small>查看边界</small>
            <ChevronRight size={16} />
          </button>
        </section>

        <section className="profile-danger-zone">
          <div>
            <h3>重置体验数据</h3>
            <p>清空购物车、订单、收藏和配送信息，并恢复初始体验余额。</p>
          </div>
          <button onClick={resetExperience}>重置</button>
        </section>
      </main>
    );
  }

  const pageContent = {
    home: renderHome,
    new: renderNewProducts,
    discover: renderDiscover,
    search: renderSearch,
    category: renderCategory,
    product: renderProduct,
    cart: renderCart,
    checkout: renderCheckout,
    payment: renderPayment,
    orders: renderOrders,
    order: renderOrder,
    profile: renderProfile,
  }[page]();

  return (
    <div className="app-root">
      <div className="desktop-topbar">
        <div className="desktop-topbar-inner">
          <span>拟购 · 模拟购物实验室</span>
          <span><ShieldCheck size={14} /> 商品、支付、配送、售后均为模拟</span>
          <div>
            <button onClick={() => navigate("orders")}>我的订单</button>
            <button onClick={() => navigate("profile")}>
              <UserRound size={15} /> {address?.name ?? "访客"}
            </button>
          </div>
        </div>
      </div>
      {pageContent}
      {!["product", "checkout", "payment", "order"].includes(page) && (
        <nav className="bottom-nav" aria-label="主导航">
          <button className={page === "home" ? "active" : ""} onClick={() => navigate("home")}>
            <Home size={21} />
            <span>首页</span>
          </button>
          <button className={page === "new" ? "active" : ""} onClick={() => navigate("new")}>
            <Sparkles size={21} />
            <span>新品</span>
          </button>
          <button className={page === "discover" ? "active" : ""} onClick={() => navigate("discover")}>
            <Compass size={21} />
            <span>逛逛</span>
          </button>
          <button className={page === "cart" ? "active" : ""} onClick={() => navigate("cart")}>
            <span className="nav-icon-wrap">
              <ShoppingBag size={21} />
              {cartCount > 0 && <em>{cartCount}</em>}
            </span>
            <span>购物车</span>
          </button>
          <button className={page === "profile" ? "active" : ""} onClick={() => navigate("profile")}>
            <UserRound size={21} />
            <span>我的</span>
          </button>
        </nav>
      )}

      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={17} />
          {toast}
        </div>
      )}

      {addressOpen && (
        <div className="modal-backdrop" onMouseDown={() => setAddressOpen(false)}>
          <section className="modal-sheet address-sheet" onMouseDown={(event) => event.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span>SIMULATED ADDRESS</span>
                <h2>模拟配送信息</h2>
              </div>
              <button
                className="icon-button"
                aria-label="关闭模拟配送信息"
                onClick={() => setAddressOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <div className="simulation-form-notice">
              <ShieldCheck size={18} />
              <p><strong>信息只用于页面模拟</strong>，不会发送给商家、快递公司或真实配送员。</p>
            </div>
            <button
              className="demo-address-button"
              onClick={() => {
                setAddressDraft({ ...demoAddress, isDemo: false });
                setToast("已填入一组演示配送信息");
              }}
            >
              <Sparkles size={17} />
              一键生成演示配送信息
            </button>
            <div className="address-form-grid">
              <label>
                <span>收货人</span>
                <input
                  value={addressDraft.name}
                  onChange={(event) => setAddressDraft({ ...addressDraft, name: event.target.value })}
                  placeholder="姓名或虚拟称呼"
                />
              </label>
              <label>
                <span>联系方式</span>
                <input
                  value={addressDraft.phone}
                  onChange={(event) => setAddressDraft({ ...addressDraft, phone: event.target.value })}
                  placeholder="可填写脱敏手机号"
                />
              </label>
              <label className="full">
                <span>收货地区</span>
                <input
                  value={addressDraft.region}
                  onChange={(event) => setAddressDraft({ ...addressDraft, region: event.target.value })}
                  placeholder="省、市、区县、街道"
                />
              </label>
              <label className="full">
                <span>详细地址</span>
                <input
                  value={addressDraft.detail}
                  onChange={(event) => setAddressDraft({ ...addressDraft, detail: event.target.value })}
                  placeholder="楼栋、门牌或自提点名称"
                />
              </label>
            </div>
            <div className="address-label-row">
              <span>地址标签</span>
              {["家", "公司", "学校", "其他"].map((label) => (
                <button
                  key={label}
                  className={addressDraft.label === label ? "active" : ""}
                  onClick={() => setAddressDraft({ ...addressDraft, label })}
                >
                  {label}
                </button>
              ))}
            </div>
            <button className="primary-button wide-button" onClick={saveAddress}>
              保存模拟配送信息
            </button>
          </section>
        </div>
      )}

    </div>
  );
}
