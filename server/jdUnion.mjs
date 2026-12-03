import { createHash } from "node:crypto";

const DEFAULT_ENDPOINT = "https://api.jd.com/routerjson";

export class JdUnionError extends Error {
  constructor(message, code = "JD_UNION_ERROR", status = 502) {
    super(message);
    this.name = "JdUnionError";
    this.code = code;
    this.status = status;
  }
}

function formatJdTimestamp() {
  const parts = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day} ${values.hour}:${values.minute}:${values.second}`;
}

function signJdParams(params, appSecret) {
  const entries = Object.entries(params)
    .filter(([key, value]) => key !== "sign" && value !== undefined && value !== null && value !== "")
    .sort(([left], [right]) => left.localeCompare(right));
  const payload = entries.map(([key, value]) => `${key}${value}`).join("");
  return createHash("md5")
    .update(`${appSecret}${payload}${appSecret}`, "utf8")
    .digest("hex")
    .toUpperCase();
}

function decodeResult(raw) {
  if (!raw) throw new JdUnionError("京东联盟接口没有返回结果");
  if (typeof raw === "object") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    throw new JdUnionError("京东联盟返回内容无法解析");
  }
}

function getNestedProductData(payload) {
  const envelope =
    payload?.jd_union_open_goods_query_responce ??
    payload?.jd_union_open_goods_query_response ??
    Object.values(payload ?? {}).find(
      (value) => value && typeof value === "object" && ("queryResult" in value || "result" in value),
    );

  const result = decodeResult(envelope?.queryResult ?? envelope?.result);
  if (Number(result.code) !== 200) {
    throw new JdUnionError(
      String(result.message ?? result.msg ?? "京东联盟商品查询失败"),
      `JD_UNION_${result.code ?? "UNKNOWN"}`,
    );
  }

  if (Array.isArray(result.data)) return result.data;
  if (Array.isArray(result.data?.data)) return result.data.data;
  if (Array.isArray(result.data?.resultList)) return result.data.resultList;
  return [];
}

function inferCategory(product) {
  const text = [
    product.skuName,
    product.categoryInfo?.cid1Name,
    product.categoryInfo?.cid2Name,
    product.categoryInfo?.cid3Name,
    product.brandName,
  ]
    .filter(Boolean)
    .join(" ");
  const rules = [
    ["mother", /母婴|奶粉|纸尿裤|童装|婴儿|儿童/],
    ["beauty", /美妆|护肤|香水|口红|彩妆|洗护/],
    ["food", /食品|咖啡|茶|坚果|零食|粮油|饮料/],
    ["books", /图书|教育|文具|小说|文学/],
    ["pet", /宠物|猫粮|狗粮|猫砂|宠物用品/],
    ["sports", /运动|户外|健身|瑜伽|骑行|球类/],
    ["fashion", /服饰|男装|女装|鞋|包|服装|内衣/],
    ["home", /家居|家具|家纺|厨房|灯具|布艺/],
    ["appliance", /家电|冰箱|洗衣机|电视|空调|净化器/],
    ["digital", /手机|数码|电脑|耳机|相机|平板|键鼠|音箱/],
  ];
  return rules.find(([, pattern]) => pattern.test(text))?.[0] ?? "digital";
}

function normalizeProduct(product) {
  const skuId = product.skuId ?? product.skuID ?? product.id;
  const priceInfo = product.priceInfo ?? {};
  const imageList = product.imageInfo?.imageList ?? [];
  const firstImage =
    imageList[0]?.url ??
    product.imageInfo?.whiteImage ??
    product.imageUrl ??
    product.images?.[0];
  const price = Number(priceInfo.lowestPrice ?? priceInfo.price ?? product.price ?? 0);
  const originalPrice = Number(priceInfo.price ?? product.originalPrice ?? price);
  const goodRate = Number(product.goodCommentsShare ?? 0);

  return {
    source: "jd_union",
    id: `jd-${skuId}`,
    skuId: String(skuId ?? ""),
    name: String(product.skuName ?? product.title ?? "京东商品"),
    brand: String(product.brandName ?? product.shopInfo?.shopName ?? "京东联盟"),
    category: inferCategory(product),
    price: Number.isFinite(price) ? price : 0,
    originalPrice:
      Number.isFinite(originalPrice) && originalPrice >= price ? originalPrice : price,
    rating: goodRate > 5 ? Math.min(5, goodRate / 20) : goodRate > 0 ? goodRate : 4.8,
    reviews: Number(product.comments ?? 0),
    shopName: String(product.shopInfo?.shopName ?? ""),
    imageUrl: firstImage ? String(firstImage) : "",
    url: String(product.materialUrl ?? product.jumpUrl ?? ""),
    coupon:
      product.couponInfo?.couponList?.find((coupon) => Number(coupon.discount) > 0) ?? null,
    sales: Number(product.inOrderCount30Days ?? product.inOrderCount30DaysSku ?? 0),
  };
}

export function getJdUnionConfig() {
  return {
    appKey: String(process.env.JD_UNION_APP_KEY ?? "").trim(),
    appSecret: String(process.env.JD_UNION_APP_SECRET ?? "").trim(),
    accessToken: String(process.env.JD_UNION_ACCESS_TOKEN ?? "").trim(),
    endpoint: String(process.env.JD_UNION_ENDPOINT ?? DEFAULT_ENDPOINT).trim(),
  };
}

export function isJdUnionConfigured() {
  const config = getJdUnionConfig();
  return Boolean(config.appKey && config.appSecret);
}

export async function searchJdUnionProducts({ keyword, pageIndex = 1, pageSize = 20 }) {
  const config = getJdUnionConfig();
  if (!config.appKey || !config.appSecret) {
    throw new JdUnionError(
      "未配置京东联盟 appKey/appSecret，请在 .env.local 中设置",
      "JD_UNION_NOT_CONFIGURED",
      503,
    );
  }

  const goodsReqDTO = {
    keyword,
    pageIndex: Math.max(1, Number(pageIndex) || 1),
    pageSize: Math.min(30, Math.max(1, Number(pageSize) || 20)),
  };
  const params = {
    method: "jd.union.open.goods.query",
    app_key: config.appKey,
    access_token: config.accessToken || undefined,
    timestamp: formatJdTimestamp(),
    format: "json",
    v: "1.0",
    sign_method: "md5",
    "360buy_param_json": JSON.stringify({ goodsReqDTO }),
  };
  params.sign = signJdParams(params, config.appSecret);

  let response;
  try {
    response = await fetch(config.endpoint, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
      },
      body: new URLSearchParams(params),
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    throw new JdUnionError(
      `无法连接京东联盟接口：${error instanceof Error ? error.message : "网络错误"}`,
      "JD_UNION_NETWORK_ERROR",
    );
  }

  if (!response.ok) {
    throw new JdUnionError(
      `京东联盟接口响应异常：HTTP ${response.status}`,
      "JD_UNION_HTTP_ERROR",
    );
  }

  const payload = await response.json();
  const products = getNestedProductData(payload)
    .map(normalizeProduct)
    .filter((product) => product.skuId && product.name);

  return {
    source: "jd_union",
    sourceLabel: "京东联盟开放平台",
    query: goodsReqDTO,
    fetchedAt: new Date().toISOString(),
    products,
  };
}
