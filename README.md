<div align="center">

<img src="frontend/public/favicon.svg" width="72" alt="Tijara logo" />

# Tijara · تجارة

**A multi-vendor marketplace for Jordan. It has AI search in Arabic and English, recommendations, review summaries, fraud screening, demand forecasting for sellers, split shipments and live order tracking.**

[![CI](https://github.com/WhisperVoidXAI/tijara-marketplace/actions/workflows/ci.yml/badge.svg)](https://github.com/WhisperVoidXAI/tijara-marketplace/actions/workflows/ci.yml)
![Python](https://img.shields.io/badge/Python-3.11%20%7C%203.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white)
![NumPy](https://img.shields.io/badge/NumPy-BM25%20%C2%B7%20CF%20%C2%B7%20Holt-013243?logo=numpy&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)

### [▶ Open the live demo · جرّب النسخة الحية](https://whispervoidxai.github.io/tijara-marketplace/)

[English](#overview) · [العربية](#نظرة-عامة)

<img src="docs/screenshots/home.jpg" alt="Tijara storefront with AI search and today's deals" width="900" />

</div>

---

## Overview

**[Try it live](https://whispervoidxai.github.io/tijara-marketplace/)**: the whole system, server included, runs in your browser ([how it works](demo/README.md)). The first visit downloads about 17 MB. Pick a demo account on the sign-in page. The data is made up, and your changes stay on your device.

Tijara connects three groups of people on one platform:

- **Shoppers** search a catalogue from many independent stores and fill one cart. Checkout happens once, and each store ships its own parcel, which the shopper can track live.
- **Sellers** run their store from a Seller Center. They manage orders, listings, stock, returns, reviews, coupons and payouts there, with AI tools that write listings and plan restocks.
- **The operator** approves sellers, sets commission per category, reviews risky orders, pays sellers and watches the whole marketplace.

| | |
|---|---|
| 🔎 **Search that understands you** | You can type *"wireless earbuds under 50"*, *"4 star laptop"* or *"عطر عود بأقل من 30"*. The query parser picks out price limits, rating, colour, *on sale* and *free shipping*, and shows each one as a chip you can remove. The rest of the query goes through a field-weighted **BM25** index with typo correction (*hedphones → headphone*), Arabic normalisation and light stemming, and Arabic–English synonyms, so *هاتف* finds a *smartphone*. The search box also suggests as you type. |
| 🧠 **Recommendations** | Recommendations mix collaborative filtering and content similarity, all built with NumPy. **Frequently bought together** comes from item-to-item cosine over baskets. **Similar products** compares TF-IDF vectors with sub-category and price bonuses. **For you** works from each shopper's purchases and wishlist, with recent activity counting more. |
| ⭐ **Review intelligence** | Reviews in Arabic and English are split into clauses and scored with a lexicon that handles negation (*"not good"*, *"مش حلو"*) and intensifiers. Each aspect (sound, battery, fit, delivery, value…) gets its own score, and every product page shows the pros and cons customers mention most. |
| 🛡️ **Fraud screening** | Every order gets a transparent risk score from 0 to 100, with reasons in both languages: a new account, a large cash-on-delivery basket, many units of one item, a different city and so on. Orders that score high are **held** until an admin approves or cancels them, and they don't count as sales in the meantime. |
| 📦 **Demand forecasting** | Each product's weekly sales are fitted with **Holt's linear method**. The fit gives days of stock left, the expected sell-out date and a reorder quantity with safety stock sized for a 95 % service level. Sellers also get a low-stock alert. |
| ✍️ **AI listing tools** | Sellers get product descriptions written in both languages in one click. If `OPENAI_API_KEY` is set, a model polishes the wording. A **price check** compares a listing with similar products and suggests a price band between the 25th and 75th percentiles of those products. |
| 🛒 **Real marketplace logic** | The cart is split by store, with per-store shipping and free-shipping thresholds. Coupons can come from the platform or from a store. Commission depends on the category, and the platform pays for its own discounts. A parcel can be cancelled on its own. Customers have a 14-day return window, sellers get paid after a 7-day hold, and stock is checked again at checkout. |
| ⚡ **Live updates** | A WebSocket hub sends order events to everyone involved: the seller hears about a new order, the shopper sees each parcel move, and the operator is told about held orders. The order tracker updates without a reload. |
| 🔐 **Roles & audit** | There are three roles. Data is scoped on the server, so a seller only ever sees their own parcels. The platform uses JWT sign-in, limits repeated login attempts and records every admin and seller action in an audit log. |
| 🌍 **Bilingual** | Every screen works in English and in Arabic with full right-to-left layout, in both light and dark themes. A unit test checks that all 539 translation keys exist in both languages. |

Every AI feature runs **locally and gives the same result each time**, with no API key needed. An OpenAI-compatible model is used only to polish listing descriptions, and only when you set a key.

## Screenshots

| Search that understands price limits | Product page |
|---|---|
| <img src="docs/screenshots/search.jpg" alt="Search results for 'running shoes under 60' with the understood price filter" /> | <img src="docs/screenshots/product.jpg" alt="Product page with variants, delivery date and seller card" /> |
| **One cart, many stores** | **Live order tracking per parcel** |
| <img src="docs/screenshots/cart.jpg" alt="Cart split by store with free-shipping progress and a coupon" /> | <img src="docs/screenshots/order-tracking.jpg" alt="Order with one parcel shipped and one awaiting the seller" /> |
| **Seller Center** | **Demand forecast & restock advice** |
| <img src="docs/screenshots/vendor-dashboard.jpg" alt="Seller dashboard with revenue trend, to-do list and balance" /> | <img src="docs/screenshots/inventory.jpg" alt="Inventory cards with weekly sales, forecast and reorder quantity" /> |
| **AI listing writer & price check** | **Risk review** |
| <img src="docs/screenshots/ai-listing.jpg" alt="Product editor with bilingual AI descriptions and a price comparison" /> | <img src="docs/screenshots/risk-review.jpg" alt="Held orders with risk scores and the reasons behind them" /> |
| **Marketplace overview** | **Arabic, dark mode** |
| <img src="docs/screenshots/admin-overview.jpg" alt="Admin overview with GMV, commission and what needs a decision" /> | <img src="docs/screenshots/admin-ar-dark.jpg" alt="Admin overview in Arabic and dark mode" /> |

<div align="center"><img src="docs/screenshots/home-ar.jpg" alt="Arabic storefront" width="900" /></div>

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI["Next.js 15 · React 19<br/>Tailwind 4 · Recharts"]
    end
    subgraph API["FastAPI"]
        R["REST routers<br/>catalog · cart & orders · vendor<br/>admin · auth · notifications"]
        WS["WebSocket hub<br/>/api/ws"]
        AI["AI layer (NumPy)<br/>BM25 search · recommendations<br/>reviews · risk · forecast · copy"]
        LLM["Optional OpenAI-compatible LLM<br/>(description polish only)"]
    end
    DB[("SQLAlchemy 2<br/>SQLite / PostgreSQL")]
    UI -- "JSON + JWT" --> R
    UI <-- "live events" --> WS
    R --> AI
    AI -. "if OPENAI_API_KEY" .-> LLM
    R --> DB
    R -- "notify" --> WS
```

An order moves through these states. Each store's parcel moves through them independently:

```mermaid
stateDiagram-v2
    [*] --> on_hold: risk score ≥ 70
    [*] --> pending: risk score < 70
    on_hold --> pending: admin approves
    on_hold --> cancelled: admin cancels (refund)
    pending --> processing: seller accepts
    pending --> cancelled: shopper or seller cancels
    processing --> shipped: seller ships (carrier + tracking)
    processing --> cancelled: seller cancels
    shipped --> delivered
    delivered --> [*]: return window, then payout
```

```
tijara-marketplace/
├── backend/                 FastAPI app
│   ├── app/
│   │   ├── ai/              search.py (BM25) · recommend.py · reviews.py · risk.py · forecast.py · copy.py · text.py
│   │   ├── routers/         auth, catalog, orders, vendor, admin, notifications
│   │   ├── models.py        SQLAlchemy models: stores, products & variants, split orders, returns, payouts…
│   │   ├── services.py      cart quotes, coupons, commission, fulfilment state machine, balances
│   │   ├── realtime.py      WebSocket connection hub
│   │   └── seed.py          13 stores, 113 products, ~2,200 orders and 1,300 reviews for the demo
│   └── tests/               80 pytest tests
├── frontend/                Next.js app (App Router)
│   └── src/
│       ├── app/             storefront pages and the /app workspace (shopper, seller, admin)
│       ├── components/      UI kit, product cards, charts, order tracker, shell
│       └── lib/             API client, i18n dictionary (en/ar), cart, live notifications
├── docs/screenshots/
└── docker-compose.yml
```

## Quick start

### With Docker

```bash
docker compose up --build
```

Open http://localhost:3000. The API runs at http://localhost:8000, and its interactive docs are at http://localhost:8000/docs.

### Local development

```bash
# API
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env
uvicorn app.main:app --reload

# Web (in a second terminal)
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

The first time the API starts, it creates the database and fills it with a realistic marketplace: 12 live stores and one waiting for approval, 113 products with 355 variants, a year of orders (about 2,200) with returns and payouts, and 1,300 reviews, half of them in Arabic.

### Demo accounts

All demo accounts use the password `tijara12345`. The login page also has one-click buttons.

| Role | E-mail | Sees |
|---|---|---|
| Shopper | `customer@tijara.dev` | orders, parcel tracking, returns, wishlist |
| Seller | `vendor@tijara.dev` | the Seller Center of *Nova Electronics* |
| Administrator | `admin@tijara.dev` | the whole marketplace, risk review, payouts, users & audit |

Coupons to try: `WELCOME10`, `TIJARA5`, `NOVA25`, `GLOW15`, `MOCHA10`, `STEP20`.

## Configuration

The API reads its settings from environment variables or from `backend/.env`. See [`backend/.env.example`](backend/.env.example).

| Variable | Default | Purpose |
|---|---|---|
| `TIJARA_DATABASE_URL` | `sqlite:///./tijara.db` | Any SQLAlchemy URL |
| `TIJARA_SECRET_KEY` | dev value | Key that signs JWTs: **change it in production** |
| `TIJARA_CORS_ORIGINS` | `["http://localhost:3000"]` | Web origins allowed to call the API |
| `TIJARA_SEED_DEMO_DATA` | `true` | Fill an empty database with the demo marketplace |
| `TIJARA_RISK_HOLD_THRESHOLD` | `70` | Orders that score at or above this wait for an admin |
| `TIJARA_PAYOUT_HOLD_DAYS` / `TIJARA_RETURN_WINDOW_DAYS` | `7` / `14` | Payout clearing and return rules |
| `OPENAI_API_KEY` | – | Optional: has an LLM polish product descriptions |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | API base URL for the web app |

## API

<details>
<summary>Main endpoints (the full OpenAPI spec is at <code>/docs</code>)</summary>

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/auth/login` · `/register` · `/apply` | Sign in, sign up, apply to sell |
| `GET` | `/api/products` | Search: `q` in natural language, facets, filters, sort, pages |
| `GET` | `/api/search/suggest` | Suggestions as you type |
| `GET` | `/api/products/{id}` · `/similar` · `/bought-together` · `/reviews` | Product, recommendations, reviews with their AI summary |
| `GET` | `/api/recommendations` · `/api/home` | Personal picks, home page sections |
| `POST` | `/api/cart/quote` | Price a cart: split by store, shipping, coupon |
| `POST/GET` | `/api/orders` · `/api/orders/{id}` | Checkout (simulated payment), order history |
| `POST` | `/api/orders/{id}/parcels/{parcel}/cancel` · `/api/returns` · `/api/reviews` | Cancel a parcel, return an item, write a review |
| `GET/POST` | `/api/vendor/orders/{id}/accept · ship · deliver · cancel` | Seller fulfilment |
| `GET/POST/PUT` | `/api/vendor/products` · `/inventory` · `/returns` · `/reviews` · `/coupons` · `/payouts` | Seller Center |
| `POST` | `/api/vendor/ai/describe` · `/api/vendor/ai/price-check` | AI listing tools |
| `GET/POST` | `/api/admin/risk` · `/risk/{id}/approve` · `/cancel` | Risk review |
| `GET/PATCH/POST` | `/api/admin/stores` · `/categories` · `/payouts` · `/coupons` · `/users` · `/audit` | Operations |
| `WS` | `/api/ws?token=…` | Live notifications |

</details>

## Tests

```bash
cd backend && ruff check . && ruff format --check . && pytest -q           # 80 tests
cd frontend && npm run typecheck && npm test && npm run build              # types, i18n parity, build
```

The backend tests cover:

- sign-in, roles, and data scoping between sellers
- the search parser and BM25 ranking in both languages, including typos
- recommendations, review sentiment and aspects, risk scoring and forecasting
- cart quotes, coupons and commission
- the fulfilment state machine and split shipments, cancellations, returns and refunds
- held orders staying out of revenue until approved, seller balances and payouts

CI runs these on Python 3.11 and 3.12, then builds the Docker images and smoke-tests the API container.

> ℹ️ This is a portfolio project. The stores, brands, people and orders are fictional and generated, and payments are simulated: no card details are ever collected.

---

## نظرة عامة

**[جرّبه مباشرة](https://whispervoidxai.github.io/tijara-marketplace/)**: النظام كاملًا، ومعه الخادم، يعمل داخل متصفحك ([كيف يعمل](demo/README.md)). أول زيارة تُنزّل نحو 17 ميغابايت. اختر حسابًا تجريبيًا من صفحة الدخول. البيانات خيالية، وتغييراتك تبقى على جهازك.

**تجارة** سوق إلكتروني متعدد البائعين للأردن، ويجمع ثلاث فئات على منصة واحدة:

- **المتسوّق:** يبحث في منتجات متاجر مستقلة كثيرة ويضعها في سلة واحدة. يدفع مرة واحدة، وكل متجر يشحن طرده بنفسه، ويتابع المتسوّق كل طرد لحظة بلحظة.
- **البائع:** يدير متجره من «مركز البائع»: الطلبات والمنتجات والمخزون والمرتجعات والتقييمات والكوبونات والدفعات، ومعه أدوات ذكاء اصطناعي تكتب وصف المنتج وتخطط لإعادة التخزين.
- **مشغّل المنصة:** يوافق على البائعين، ويحدد العمولة لكل قسم، ويراجع الطلبات المشبوهة، ويحوّل للبائعين مستحقاتهم، ويتابع أداء السوق كله.

| | |
|---|---|
| 🔎 **بحث يفهمك** | اكتب «عطر عود بأقل من 30» أو «wireless earbuds under 50». يستخرج المحلل حدود السعر والتقييم واللون والعروض والشحن المجاني، ويعرض كل واحد منها في وسم يمكنك حذفه. وبقية الكلمات تمر على فهرس **BM25** يصحح الأخطاء الإملائية ويوحّد أشكال الحروف العربية، ويربط المرادفات بين اللغتين، فكلمة «هاتف» تجد «smartphone». |
| 🧠 **توصيات** | قسم «يُشترى معًا» مبني على تشابه السلال، و«منتجات مشابهة» على تشابه النصوص (TF-IDF)، و«مختار لك» على مشتريات المتسوّق وقائمة أمنياته. |
| ⭐ **تحليل التقييمات** | تُحلَّل المشاعر في التقييمات العربية والإنجليزية جملةً جملة، مع فهم النفي مثل «مش حلو» والتوكيد مثل «جدًا». ثم تُلخَّص في إيجابيات وسلبيات لكل منتج: الصوت والبطارية والمقاس والتوصيل والقيمة. |
| 🛡️ **كشف الاحتيال** | لكل طلب درجة مخاطرة من 0 إلى 100، وأسبابها مكتوبة باللغتين. الطلب الخطِر **يُعلَّق** حتى يوافق عليه المسؤول أو يلغيه، ولا يُحسب ضمن المبيعات قبل ذلك. |
| 📦 **التنبؤ بالطلب** | تُحلَّل مبيعات كل منتج أسبوعيًا بطريقة «هولت». تظهر للبائع الأيام المتبقية قبل نفاد المخزون، وتاريخ النفاد المتوقع، والكمية المقترحة لإعادة الطلب مع مخزون أمان. |
| ✍️ **أدوات البائع الذكية** | يكتب النظام وصف المنتج بالعربية والإنجليزية بنقرة واحدة، ويقارن سعر المنتج بمنتجات مشابهة ويقترح نطاقًا مناسبًا. |
| 🛒 **منطق سوق حقيقي** | السلة مقسّمة حسب المتجر، ولكل متجر رسوم شحن وحد للشحن المجاني. هناك كوبونات من المنصة وأخرى من المتاجر، وعمولة تختلف حسب القسم. يمكن إلغاء طرد واحد دون بقية الطلب، وللمتسوّق 14 يومًا للإرجاع، وتُحوَّل مستحقات البائع بعد 7 أيام من التوصيل. |
| ⚡ **لحظي** | إشعارات فورية عبر WebSocket للبائع والمتسوّق والمسؤول، وصفحة تتبع الطلب تتحدث دون إعادة تحميل. |
| 🌍 **ثنائي اللغة** | الواجهة كاملة بالعربية (من اليمين إلى اليسار) والإنجليزية، بالوضعين الفاتح والداكن. |

تعمل كل أجزاء الذكاء الاصطناعي **محليًا ودون أي مفتاح API**. أما مفتاح OpenAI فاختياري، ويُستخدم فقط لتحسين صياغة أوصاف المنتجات.

### التشغيل السريع

```bash
docker compose up --build
```

ثم افتح http://localhost:3000. كلمة مرور جميع الحسابات التجريبية هي `tijara12345`، وفي صفحة الدخول أزرار دخول سريع للمتسوّق والبائع والمسؤول.

> ℹ️ هذا مشروع لعرض الأعمال: المتاجر والعلامات التجارية والأشخاص والطلبات كلها خيالية ومولَّدة، والدفع محاكاة ولا تُطلب أي بيانات بطاقة.

## License

[MIT](LICENSE)
