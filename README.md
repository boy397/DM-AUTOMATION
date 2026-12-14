# DMGennie — Instagram Automation & Lead Generation Platform

DMGennie is a creator- and business-focused Instagram DM automation platform. It enables users to connect an Instagram Professional account via Meta OAuth, build keyword triggers and visual node-based automation flows, capture leads from comments/stories/DMs, and track performance metrics with Starter and Pro subscription tiers.

---

## Key Features

- **Visual Flow Builder & Keyword Triggers**: Drag-and-drop node graph editor powered by `@xyflow/react` (`src/pages/flows/FlowBuilderPage.tsx`) alongside keyword-based comment/story/DM triggers.
- **Meta Graph API v25.0 Webhook Engine**: Real-time `comments` and `messaging` webhook processing (`api/webhook.js`) with `X-Hub-Signature-256` HMAC verification, self-comment protection, optional media targeting, atomic plan DM counters, and a 700/hr rate-limit guard.
- **Instagram Business Login & Compliance**: OAuth flow with HMAC-signed state, 60-day token refresh, media/profile sync, and Meta Data Deletion & Deauthorize callbacks (`api/auth.js`).
- **Unified Dashboard & Analytics**: Performance snapshot metrics, floating recent activity overlay, contacts/leads management with CSV export (formula-injection safe), onboarding checklist, and interactive product tours (`driver.js`).
- **Dual Payment Gateways**: Multi-currency billing supporting Razorpay (INR/USD subscriptions & intro offers) and Dodo Payments (`api/billing.js`, `server/billingConfig.js`, `server/dodoApi.js`).
- **Role-Based Admin Panel**: Backend-verified admin dashboard (`/admin`) for user, subscription, and platform management (`api/admin.js`, `src/pages/AdminDashboard.tsx`).
- **Security Hardening**: Strict RLS and revoked client privileges on `user_settings`, security headers & CSP in `vercel.json`, and verified account deletion (`DELETE /api/me`).

---

## Architecture

DMGennie uses a **single-page React frontend** paired with a **shared serverless/Express backend** that can be deployed either as **Vercel Serverless Functions** (`api/*.js`) or as a standalone **AWS Express server** (`server/awsServer.js`) wrapping those exact same handlers.

```mermaid
flowchart LR
    User["User Browser"] -->|HTTPS| FE["Frontend SPA\n(React + Vite + Tailwind)"]
    FE -->|"/api/* (Auth Bearer JWT)"| API

    subgraph Backend ["Backend Layer (Vercel Functions or AWS Express)"]
        API["API Handlers\n(api/*.js)"]
        AWS["AWS Express Adapter\n(server/awsServer.js)"]
        Engine["Domain & Engine Modules\n(server/*.js)"]
        AWS --> API
        API --> Engine
    end

    Engine -->|Service Role / RPCs| Supa[("Supabase\n(Auth + PostgreSQL)")]
    Engine -->|Graph API v25.0| Meta["Meta / Instagram API"]
    Meta -->|"Webhooks (HMAC-SHA256)"| API
    Engine -->|Checkout & Webhooks| Pay["Razorpay / Dodo Payments"]
    Pay -->|"Billing Webhooks"| API
```

### Architectural Layers

1. **Frontend (`src/`)**
   - Built with React 18, TypeScript, Vite, Tailwind CSS, and `shadcn/ui`.
   - Client-side routing via `react-router-dom` (`src/App.tsx`) with `ProtectedRoute` and `AdminRoute` guards backed by `AuthContext`.
   - Local development proxies `/api`, `/webhook`, and `/auth` to `http://localhost:3000` (`vite.config.ts`).

2. **API Layer (`api/`)**
   - Vercel Serverless Function handlers (`activity.js`, `admin.js`, `auth.js`, `billing.js`, `contacts.js`, `dashboard.js`, `flows.js`, `me.js`, `session.js`, `triggers.js`, `webhook.js`).
   - `vercel.json` maps clean REST paths (e.g., `/api/settings`, `/api/billing/:action`, `/webhook`, `/auth/instagram/callback`) to these handlers and enforces security headers.

3. **Shared Server Modules & AWS Adapter (`server/`)**
   - `server/awsServer.js` mounts all `api/*.js` handlers onto Express with raw-body preservation for webhook HMAC verification and `/health` checks for ALB/ECS.
   - Domain modules (`flowEngine.js`, `instagramApi.js`, `supabaseApi.js`, `billingConfig.js`, `dodoApi.js`, `dashboardMetrics.js`, `contactsData.js`, `adminUtils.js`) encapsulate business logic and unit tests (`*.test.mjs`).

4. **Database & Auth (`supabase/`)**
   - Supabase Auth handles user sign-in/OAuth; PostgreSQL stores `triggers`, `flows`, `activity_log`, `user_settings`, and `user_roles`.
   - Migrations in `supabase/migrations/` manage schema evolution, performance indexes, atomic counter RPCs, and `user_settings` privilege lockdown.

---

## Folder Structure

```text
DM-AUTOMATION/
├── api/                          # Vercel Serverless Function handlers
│   ├── activity.js               # Recent activity feed endpoint
│   ├── admin.js                  # Admin management endpoints
│   ├── auth.js                   # Instagram OAuth, Graph profile/media, Meta callbacks
│   ├── billing.js                # Razorpay & Dodo checkout + billing webhooks
│   ├── contacts.js               # Lead contacts & CSV export
│   ├── dashboard.js              # Dashboard summary & metrics
│   ├── flows.js                  # Visual automation flows CRUD
│   ├── me.js                     # User profile, settings, & account deletion
│   ├── session.js                # Edge country detection (/api/session)
│   ├── triggers.js               # Keyword triggers CRUD
│   ├── webhook.js                # Meta Instagram comments & DM webhook processor
│   └── webhook.test.mjs          # Webhook handler unit tests
├── server/                       # Shared backend logic & AWS Express adapter
│   ├── awsServer.js              # Express server wrapping api/*.js for AWS/local dev
│   ├── adminUtils.js             # Admin helpers (+ adminUtils.test.mjs)
│   ├── billingConfig.js          # Plan pricing, currency & gateway config (+ .test.mjs)
│   ├── contactsData.js           # Contact aggregation & formatting
│   ├── dashboardMetrics.js       # Metric aggregation helpers (+ .test.mjs)
│   ├── dodoApi.js                # Dodo Payments API & webhook verification
│   ├── flowEngine.js             # Visual flow execution engine (+ .test.mjs)
│   ├── index.js                  # Legacy local-dev server
│   ├── instagramApi.js           # Meta Graph API v25.0 client (+ .test.mjs)
│   ├── supabaseApi.js            # Supabase service-role client & helpers
│   └── package.json              # Standalone server package manifest
├── src/                          # React + TypeScript frontend
│   ├── components/               # UI & marketing components
│   │   ├── admin/                # Admin dashboard shared components
│   │   ├── reviewer/             # Meta App Review demo components
│   │   └── ui/                   # shadcn/ui component primitives
│   ├── context/                  # React context providers (AuthContext.tsx)
│   ├── hooks/                    # Custom hooks (use-mobile.tsx)
│   ├── lib/                      # API client, Supabase client, Razorpay, tours, utils
│   ├── pages/                    # Route pages (Dashboard, Signup, Admin, Legal, etc.)
│   │   └── flows/                # Visual Flow Builder (@xyflow/react) modules
│   ├── App.tsx                   # Route definitions & auth guards
│   ├── index.css                 # Tailwind & theme tokens
│   └── main.tsx                  # React entrypoint
├── supabase/
│   └── migrations/               # Ordered PostgreSQL & RLS migrations
├── scripts/                      # Operational & seeding scripts
│   ├── seed-admin.mjs            # Seed/promote an admin user
│   └── seed-pro-user.mjs         # Seed a Pro test account
├── public/                       # Static assets & brand-assets
├── API_DOCS.md                   # Complete REST & webhook endpoint reference
├── HANDOFF.md                    # Session handoff & environment notes
├── IMPLEMENTATION_REPORT.md      # Feature implementation summary
├── index.html                    # HTML shell & pre-paint theme script
├── package.json                  # Frontend & root scripts/dependencies
├── tailwind.config.ts            # Tailwind CSS configuration
├── tsconfig*.json                # TypeScript configurations
├── vercel.json                   # Vercel rewrites & security/CSP headers
└── vite.config.ts                # Vite config & local /api proxy
```

---

## Technology Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, `shadcn/ui`, `@xyflow/react`, Framer Motion, Lucide & Hugeicons, Recharts, `driver.js`
- **Backend**: Node.js (ESM), Express 5 (`server/awsServer.js`), Vercel Serverless Functions (`api/`)
- **Database & Auth**: Supabase (PostgreSQL, Auth, Service Role API, RPCs)
- **Integrations**: Meta Instagram Business Login & Graph API `v25.0`, Razorpay, Dodo Payments

---

## Local Development Setup

### Prerequisites
- Node.js (v18+ recommended) and `npm`

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Create a `.env` or `.env.local` file in the repository root.

**Frontend (Vite):**
```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_RAZORPAY_KEY_ID=rzp_test_or_live_key
# Optional: set only when frontend & backend are on separate origins
# VITE_API_BASE_URL=http://localhost:3000
```

**Backend (`api/*.js` & `server/awsServer.js`):**
```env
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
FRONTEND_URL=http://localhost:8080

# Meta / Instagram
META_APP_SECRET=your-meta-app-secret
INSTAGRAM_CLIENT_ID=your-ig-client-id
INSTAGRAM_CLIENT_SECRET=your-ig-client-secret
WEBHOOK_VERIFY_TOKEN=your-webhook-verify-token
OAUTH_STATE_SECRET=your-oauth-state-secret

# Billing (Razorpay / Dodo Payments)
RAZORPAY_KEY_ID=rzp_test_or_live_key
RAZORPAY_KEY_SECRET=your-razorpay-secret
RAZORPAY_WEBHOOK_SECRET=your-razorpay-webhook-secret
PRO_MONTHLY_PRICE_INR=499
PRO_ANNUAL_MONTHLY_PRICE_INR=399
PRO_INTRO_FIRST_MONTH_INR=1
RAZORPAY_PRO_MONTHLY_PLAN_ID=plan_xxxxx
```

### 3. Run Locally
Start the backend API server on port `3000` (required for `/api/*`, `/webhook`, and `/auth/*` routes):
```bash
npm run start:aws
```

In a separate terminal, start the Vite frontend dev server on port `8080`:
```bash
npm run dev
```

### 4. Seed Admin / Pro Test Accounts (Optional)
```bash
# Requires SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_EMAIL, ADMIN_PASSWORD
npm run seed:admin

# Requires PRO_TEST_EMAIL, PRO_TEST_PASSWORD
npm run seed:pro
```

---

## Verification & Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite dev server on `http://localhost:8080` |
| `npm run build` | Build production frontend bundle to `dist/` |
| `npm run start:aws` | Run Express backend (`server/awsServer.js`) on port `3000` |
| `node server/billingConfig.test.mjs` | Run billing configuration unit tests |
| `node server/flowEngine.test.mjs` | Run flow engine unit tests |
| `node server/dashboardMetrics.test.mjs` | Run dashboard metrics unit tests |
| `node server/instagramApi.test.mjs` | Run Instagram API helper unit tests |
| `node server/adminUtils.test.mjs` | Run admin utility unit tests |
| `node api/webhook.test.mjs` | Run webhook handler unit tests |

For detailed endpoint contracts, payloads, and authentication requirements, see [API_DOCS.md](API_DOCS.md).
