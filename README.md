# 拟购 · 模拟购物平台

拟购是一个移动端优先的模拟购物 Web 应用，整体信息架构和购物流程参考主流综合电商，用户可以在不产生真实交易、真实支付和真实配送的前提下，完整体验从搜索商品到确认收货的购物过程。

搜索页同时支持本地模拟商品目录，以及通过京东联盟开放平台官方商品查询 API 获取的京东同款商品。

> 本项目中的拟购商品、虚拟余额、支付、订单、物流、配送员和售后均为模拟内容，不产生真实扣款、真实发货或真实物流运单。

## 功能概览

- 京东式红色搜索头、九宫格分类、活动楼层、秒杀横滑和双列推荐流
- 首页、新品、逛逛、购物车、我的五栏底部导航
- 640 件原创模拟商品，覆盖 10 个品类
- 商品图片懒加载、远程图片加载失败自动回退
- 关键词搜索、分类筛选、价格排序、搜索联想和分批加载
- 商品详情、规格选择、收藏和加入购物车
- 购物车选择、数量调整、删除和价格汇总
- 模拟收货人、联系方式、地址、配送方式和派送偏好
- 独立模拟收银台、体验余额、模拟优惠和支付说明
- 订单列表、订单详情、模拟运单和虚构配送员
- 支付后约 40 秒自动推进物流节点
- 模拟确认收货和消费复盘
- 京东联盟官方商品查询、官方图片和京东商品跳转
- 授权商品 JSON Feed 定时同步
- 浏览器本地保存购物车、订单、收藏、地址和体验余额
- 桌面端和移动端响应式布局

## 技术栈

| 模块 | 技术 |
| --- | --- |
| 前端 | React 19、TypeScript、Vite |
| UI 图标 | Lucide React |
| 样式 | 原生 CSS、响应式布局 |
| 服务端 | Node.js、Express 5 |
| 配置 | dotenv |
| 前端持久化 | localStorage |
| 商品数据源 | 本地目录、授权 JSON Feed、京东联盟开放平台 |

## 项目结构

```text
shopping/
├─ server/
│  ├─ index.mjs          Express API、静态文件服务和请求缓存
│  └─ jdUnion.mjs        京东联盟签名、请求和商品数据适配
├─ src/
│  ├─ App.tsx            页面、交互、订单和模拟物流逻辑
│  ├─ catalogSync.ts     授权商品 Feed 同步与数据标准化
│  ├─ data.ts            640 件模拟商品和分类数据
│  ├─ productImages.ts   模拟商品图片映射与图片回退
│  ├─ styles.css         全站视觉和响应式布局
│  ├─ types.ts           业务类型
│  └─ main.tsx           React 入口
├─ .env.example          环境变量模板
├─ .env.local            本地密钥配置（不提交）
├─ tsconfig.json         TypeScript 编译与类型检查配置
├─ vite.config.ts        Vite 配置和 /api 代理
├─ package.json
└─ docs/
   └─ 购物模拟平台开发文档.md
```

### 配置文件说明

| 文件 | 用途 |
| --- | --- |
| `package.json` | 项目依赖、开发、构建和启动命令 |
| `package-lock.json` | 锁定依赖版 |
| `tsconfig.json` | 统一检查 `src/` 和 `vite.config.ts` 的 TypeScript 类型 |
| `vite.config.ts` | 前端端口、API 代理和 React 插件配置 |
| `.env.example` | 可提交的环境变量模板 |
| `.env.local` | 本机密钥配置，已被 `.gitignore` 排除 |
| `.gitignore` | 排除依赖、构建产物、日志和本地密钥 |

## 快速开始

### 环境要求

- Node.js 20 或更高版本
- npm 10 或更高版本

### 安装依赖

```powershell
npm install
```

### 启动开发环境

```powershell
npm run dev
```

该命令会同时启动前端和 API：

| 服务 | 地址 |
| --- | --- |
| 前端 | http://127.0.0.1:4173/ |
| API | http://127.0.0.1:8787/ |
| 健康检查 | http://127.0.0.1:8787/api/health |

### 生产构建

```powershell
npm run build
npm start
```

`npm start` 会通过 Node 服务同时提供构建后的前端页面和 `/api` 接口。

## 主要购物流程

```text
首页浏览/搜索
  → 商品详情
  → 选择规格并加购
  → 准备模拟配送信息
  → 确认订单
  → 模拟收银台
  → 确认模拟支付
  → 待发货
  → 已揽收
  → 运输中
  → 派送中
  → 已送达
  → 确认模拟收货
  → 消费复盘
```

未主动确认收货时，物流状态仍会根据订单创建时间自动推进。订单页在没有订单时提供“创建演示订单”，可以直接查看完整物流流程。

### 模拟物流时间

| 节点 | 支付后时间 |
| --- | --- |
| 商家已接单 | 0 秒 |
| 包裹已揽收 | 6 秒 |
| 运输中 | 16 秒 |
| 派送中 | 28 秒 |
| 已送达 | 40 秒 |

## 环境变量

复制 `.env.example` 为 `.env.local`：

```powershell
Copy-Item .env.example .env.local
```

`.env.local` 已加入 `.gitignore`，不要提交到代码仓库，也不要发送给其他人。

### 商品目录同步

```bash
# 有授权的商品 JSON Feed 地址；留空时使用本地 640 件演示目录
VITE_CATALOG_FEED_URL=

# 同步间隔，最低 5000 毫秒
VITE_CATALOG_SYNC_INTERVAL_MS=30000
```

商品 Feed 示例：

```json
{
  "version": "2026-12-03T10:00:00Z",
  "source": "授权商品数据服务",
  "updatedAt": "2026-12-03T10:00:00Z",
  "products": [
    {
      "id": "licensed-p-1001",
      "name": "示例商品名称",
      "brand": "示例品牌",
      "category": "digital",
      "price": 699,
      "originalPrice": 899,
      "stock": 18,
      "imageUrl": "https://your-cdn.example.com/product-1001.jpg",
      "specs": ["标准版", "升级版"],
      "keywords": ["耳机", "蓝牙"]
    }
  ]
}
```

支持的分类值：

```text
digital、appliance、beauty、fashion、food
home、sports、pet、mother、books
```

### 京东联盟开放平台

服务端通过 `jd.union.open.goods.query` 查询京东同款商品。凭据只由 Node 服务读取，不会写入前端代码。

```bash
JD_UNION_APP_KEY=
JD_UNION_APP_SECRET=
JD_UNION_ACCESS_TOKEN=
JD_UNION_ENDPOINT=https://api.jd.com/routerjson
JD_UNION_CACHE_SECONDS=60
PORT=8787
```

配置后重启开发服务，并检查：

```text
http://127.0.0.1:8787/api/health
```

预期结果：

```json
{
  "ok": true,
  "jdUnionConfigured": true
}
```

## 京东联盟搜索说明

请求流程：

```text
浏览器搜索框
  → GET /api/jd/search?q=关键词
  → Node 服务端使用 AppKey/AppSecret 生成 MD5 签名
  → 京东联盟 jd.union.open.goods.query
  → 标准化商品数据
  → 前端显示京东同款实时结果
```

接口：

```http
GET /api/jd/search?q=耳机&pageIndex=1&pageSize=20
```

服务端会：

1. 校验关键词和分页参数。
2. 限制单个 IP 每分钟最多 20 次查询。
3. 按关键词、页码和分页大小缓存 60 秒。
4. 使用京东联盟接口返回的官方商品图片和推广链接。
5. 将价格、店铺、评分、优惠券和商品链接转换为拟购商品结构。

搜索页支持：

- 京东官方图片展示
- 京东官方商品链接跳转
- 将京东同款加入拟购模拟购物车
- 京东接口未配置、调用失败或无结果时的状态提示
- 京东接口异常时继续保留本地模拟搜索结果

京东同款加入拟购购物车后，只会进入模拟结算流程，不会在京东创建订单。

### AccessToken

`JD_UNION_ACCESS_TOKEN` 是否需要取决于当前商品查询接口和账号权限。可以先留空，只配置 AppKey 和 AppSecret。如果京东联盟返回令牌缺失或过期错误，再完成 OAuth 授权并填写令牌。

当前版本读取静态 AccessToken。若正式运行需要频繁刷新 Token，应继续增加 Refresh Token 自动刷新和安全存储机制。

## API

### 健康检查

```http
GET /api/health
```

响应不会返回 AppSecret 或 AccessToken。

### 京东商品搜索

```http
GET /api/jd/search?q=耳机&pageIndex=1&pageSize=20
```

查询参数：

| 参数 | 必填 | 说明 |
| --- | --- | --- |
| `q` | 是 | 1 到 60 个字符的搜索关键词 |
| `pageIndex` | 否 | 页码，默认 1 |
| `pageSize` | 否 | 每页数量，默认 20，最大 30 |

常见错误码：

| 错误码 | 说明 |
| --- | --- |
| `INVALID_KEYWORD` | 搜索关键词为空或过长 |
| `RATE_LIMITED` | 查询频率过高 |
| `JD_UNION_NOT_CONFIGURED` | 服务端未配置 AppKey/AppSecret |
| `JD_UNION_NETWORK_ERROR` | 无法连接京东联盟接口 |
| `JD_UNION_HTTP_ERROR` | 京东联盟 HTTP 响应异常 |
| `JD_UNION_xxx` | 京东联盟业务返回错误 |

## 本地数据

以下体验数据保存在浏览器 `localStorage`：

```text
nigou.cart.v1
nigou.favorites.v1
nigou.orders.v1
nigou.address.v1
nigou.balance.v1
```

在“我的”页面点击“重置体验数据”可以清空购物车、订单、收藏、地址和体验余额。

## 图片策略

- 本地模拟商品使用 Unsplash 商品场景照片作为演示素材。
- 京东同款使用京东联盟接口返回的官方图片地址。
- 商品图片采用懒加载。
- 远程图片加载失败时，本地商品回退到图形占位，京东商品显示来源占位。
- 正式上线时应替换为品牌授权图片、供应商 CDN 图片或自有对象存储。

## 安全注意事项

- 不要将 `AppSecret` 和 `AccessToken` 写入 `VITE_` 环境变量。
- 不要把 `.env.local` 提交到代码仓库。
- 不要把密钥、令牌或完整签名参数粘贴到聊天、工单或公开日志。
- 生产环境应在 HTTPS 下运行，并增加身份认证、权限控制和访问日志。
- 京东联盟请求必须遵守接口权限、字段展示、推广链接和调用频率要求。
- 本项目不包含京东网页抓取、接口逆向或反爬绕过逻辑。

## 当前限制

- 前端交易数据只保存在当前浏览器，不跨设备同步。
- 暂无真实账号体系、服务端订单数据库和管理后台。
- 虚拟余额不可充值、提现或兑换真实权益。
- 配送、物流、售后和评价均不接入真实业务系统。
- JD Union AccessToken 暂无自动刷新。
- 京东 API 返回数量受账号权限、接口分页和查询条件限制。

## 常见问题

### 搜索页提示京东联盟未配置

确认 `.env.local` 中的 `JD_UNION_APP_KEY` 和 `JD_UNION_APP_SECRET` 已填写，并重启 `npm run dev`。

### 健康检查显示已配置，但搜索失败

检查：

1. 应用是否开通 `jd.union.open.goods.query` 权限。
2. 当前接口是否要求 AccessToken。
3. AccessToken 是否过期。
4. 服务端终端中的京东联盟错误码和错误信息。
5. 服务器能否访问 `https://api.jd.com/routerjson`。

### 商品图片没有显示

检查图片 URL 是否允许浏览器直接访问，以及网络环境能否访问对应图片 CDN。远程图片失败时，本地商品会自动回退，不影响商品信息展示。

### 搜索数量与京东 App 不一致

拟购本地结果来自当前模拟目录；京东同款来自联盟 API 当前返回页。两者都不等同于京东 App 的全部搜索结果数量。

## 后续规划

- 增加服务端数据库、用户登录和多设备同步
- 增加商品、首页楼层和履约剧本管理后台
- 增加 OpenSearch 中文商品搜索
- 增加多包裹、异常物流和完整模拟售后
- 增加 Refresh Token 自动刷新和调用监控
- 增加内容审核、权限审计和生产级安全控制

## 相关文档

- [购物模拟平台开发文档](./docs/购物模拟平台开发文档.md)
- [Vite 文档](https://vite.dev/)
- [React 文档](https://react.dev/)
- [Express 文档](https://expressjs.com/)
- [京东联盟](https://union.jd.com/)
- [京东联盟开放平台](https://union.jd.com/openplatform/api)

