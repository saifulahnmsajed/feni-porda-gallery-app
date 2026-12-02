# ফেনী পর্দা গ্যালারী — Feni Porda Gallery

Full-stack **E-commerce Website (PWA)**, **Expo Mobile App**, and **Owner & Staff Shop Management System** for **ফেনী পর্দা গ্যালারী (Feni Porda Gallery)**, Haque Plaza, SSK Road, Feni (`01617500196`).

---

## Architecture & Workspace Layout

```text
feni-porda-gallery/
├── apps/
│   ├── api/            # Authenticated Node.js + Express REST API + SQLite WAL transactional DB
│   ├── web/            # Responsive React + Tailwind + Lucide PWA (Storefront + Admin + Print Invoices)
│   └── mobile/         # Dedicated Expo / React Native app (Home, Categories, Cart, Orders, Account)
├── packages/
│   └── shared/         # Shared TypeScript types, Zod validation schemas, BDT/Dhaka utils & FeniApiClient
├── supabase/
│   ├── migrations/     # PostgreSQL schema, Row-Level Security (RLS), and transactional RPCs
│   └── seed.sql        # Supabase production-ready seed settings & money accounts
└── .env.example        # Environment variables template
```

---

## 1. Local Startup (Zero-External-Service Mode)

The local backend (`apps/api`) uses Node.js 24's built-in `node:sqlite` (`DatabaseSync`) with WAL mode and `BEGIN IMMEDIATE` atomic transactions, so you can run and test everything locally without Docker or external cloud credentials.

### Prerequisites
- Node.js `>= 22.13` (tested on Node `24.14.0`)
- npm `>= 10`

### Install & Seed
```bash
cp .env.example .env
npm install
npm run db:migrate
npm run db:seed
```

### Run API & Web Storefront/Admin
```bash
# Terminal 1: Start API on http://localhost:4000
npm run dev:api

# Terminal 2: Start Web PWA on http://localhost:5173
npm run dev:web
```

### Run Builds & Automated Acceptance Tests
```bash
npm run build
npm test
```

---

## 2. Demo Access & Seeded Data

> **Security Note:** Demo PIN login (`DEMO_MODE=true`) is strictly for isolated local demos. Set `DEMO_MODE=false` in production and authenticate staff via Supabase Auth / password accounts.

### Staff Accounts
| Role | Email / Phone | Password | Local Demo PIN |
| :--- | :--- | :--- | :--- |
| **Owner** | `owner@feniporda.com` / `01617500196` | `DemoOwner!2026` | `1234` |
| **Salesperson** | `sales@feniporda.com` / `01811223344` | `DemoSales!2026` | `2345` |
| **Inventory Staff** | `inventory@feniporda.com` / `01911223344` | `DemoStock!2026` | `3456` |

### Customer Account & Demo Orders
- **Customer Login:** `customer@feniporda.com` (`01711223344`) / `DemoCust!2026`
- **Pending Online Order (Manual bKash):** `FPG-2611-1001`, Phone: `01711223344`, TrxID: `TRX98451234`, Tracking token: `trk-demo-1001-bkash`
- **Accepted Online Order (COD):** `FPG-2611-1002`, Phone: `01855667788`, Tracking token: `trk-demo-1002-cod`
- **Seeded Catalog:** 9 products across Mattress (`Orthopedic Mattress 6/7 Premium`), Foam, Pillow, Mattress Cover, Foam Cover, Pillow Cover, and Curtain (`Turkish Blackout Velvet Curtain`).

---

## 3. Supabase Production Database Setup

To deploy with Supabase PostgreSQL, Auth, and Storage:

1. Create a Supabase project and run the SQL files in order inside the Supabase SQL Editor (or `supabase db push`):
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_rls_policies.sql`
   - `supabase/migrations/0003_rpc_transactions.sql`
   - `supabase/seed.sql`
2. Create a public Storage bucket named `product-images` for product photos.
3. Configure `.env` with `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, a strong `JWT_SECRET`, and `DEMO_MODE=false`.
4. Never expose `SUPABASE_SERVICE_ROLE_KEY` in `apps/web` or `apps/mobile`.

---

## 4. Web Deployment (Storefront PWA & Admin)

```bash
npm run build
```
- `apps/web/dist` contains the compiled SPA, `manifest.webmanifest`, `sw.js`, and PWA icons (`192x192`, `512x512`).
- Configure `VITE_API_URL` to your HTTPS API domain before building `apps/web`.
- Offline behavior: The service worker caches catalog responses (`/api/products`, `/api/settings`) for offline browsing and routes navigation failures to `/offline`. Checkout submission explicitly requires an active online connection to validate live price and inventory.

---

## 5. Expo Mobile App (`apps/mobile`)

```bash
cd apps/mobile
npm install
EXPO_PUBLIC_API_URL=http://10.0.2.2:4000 npx expo start
```
- Use `http://10.0.2.2:4000` for Android Emulator, `http://localhost:4000` for iOS Simulator, or your LAN IP / HTTPS API URL for physical devices on Expo Go.
- Production builds require an Expo EAS account (`eas build -p android` / `eas build -p ios`), an Android Keystore, and an Apple Developer membership for iOS signing.

---

## 6. Integrations Requiring Real External Credentials

- **Supabase Cloud Project:** Requires `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `DATABASE_URL`.
- **Automated bKash / Nagad Payment Gateway:** Currently operates in verified manual TrxID submission mode (`01617500196`); automated instant checkout requires merchant API keys (`BKASH_APP_KEY`, `BKASH_APP_SECRET`, Nagad merchant private/public keys) verified server-side.
- **SMS OTP Provider:** Guest tracking OTP uses a local demo OTP (`4829`) when `DEMO_MODE=true`; production requires an SMS gateway (e.g., SSLWireless / BulkSMSBD) in `POST /api/orders/track/request-otp`.
- **App Store / Play Store Signing:** Requires Google Play Console & Apple Developer signing certificates via EAS.
