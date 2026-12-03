import dotenv from "dotenv";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  JdUnionError,
  isJdUnionConfigured,
  searchJdUnionProducts,
} from "./jdUnion.mjs";

dotenv.config({ path: ".env.local", quiet: true });
dotenv.config({ path: ".env", quiet: true });

const app = express();
const port = Number(process.env.PORT ?? 8787);
const cache = new Map();
const cacheSeconds = Math.max(0, Number(process.env.JD_UNION_CACHE_SECONDS ?? 60));
const requestWindows = new Map();

app.disable("x-powered-by");
app.use(express.json({ limit: "32kb" }));
app.use((request, response, next) => {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

app.get("/api/health", (_request, response) => {
  response.json({
    ok: true,
    jdUnionConfigured: isJdUnionConfigured(),
    now: new Date().toISOString(),
  });
});

app.get("/api/jd/search", async (request, response, next) => {
  try {
    const keyword = String(request.query.q ?? "").trim();
    const pageIndex = Number(request.query.pageIndex ?? 1);
    const pageSize = Math.min(30, Math.max(1, Number(request.query.pageSize ?? 20)));

    if (keyword.length < 1 || keyword.length > 60) {
      return response.status(400).json({
        code: "INVALID_KEYWORD",
        message: "搜索词长度必须在 1 到 60 个字符之间",
      });
    }

    const clientKey = request.ip ?? "local";
    const now = Date.now();
    const activeRequests = (requestWindows.get(clientKey) ?? []).filter(
      (timestamp) => now - timestamp < 60000,
    );
    if (activeRequests.length >= 20) {
      return response.status(429).json({
        code: "RATE_LIMITED",
        message: "请求过于频繁，请稍后再试",
      });
    }
    requestWindows.set(clientKey, [...activeRequests, now]);

    const cacheKey = `${keyword.toLowerCase()}|${pageIndex}|${pageSize}`;
    const cached = cache.get(cacheKey);
    if (cached && Date.now() - cached.createdAt < cacheSeconds * 1000) {
      return response.json({ ...cached.data, cached: true });
    }

    const data = await searchJdUnionProducts({ keyword, pageIndex, pageSize });
    cache.set(cacheKey, { createdAt: Date.now(), data });
    return response.json({ ...data, cached: false });
  } catch (error) {
    if (error instanceof JdUnionError) {
      return response.status(error.status).json({
        code: error.code,
        message: error.message,
      });
    }
    return next(error);
  }
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distPath = path.resolve(__dirname, "..", "dist");
app.use(express.static(distPath));
app.get(/.*/, (request, response, next) => {
  if (request.path.startsWith("/api/")) return next();
  return response.sendFile(path.join(distPath, "index.html"));
});

app.use((error, _request, response, _next) => {
  console.error("[server]", error);
  response.status(500).json({
    code: "INTERNAL_ERROR",
    message: "服务端处理请求时发生错误",
  });
});

app.listen(port, "127.0.0.1", () => {
  console.log(`[api] http://127.0.0.1:${port}`);
  console.log(
    `[api] JD Union ${isJdUnionConfigured() ? "已配置" : "未配置，将返回明确的配置提示"}`,
  );
});
