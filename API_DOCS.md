# DM-GENIE API Documentation

Complete reference for all backend endpoints served by **Vercel Serverless Functions** (`api/*.js`) and the **AWS Express Server** ([server/awsServer.js](file:///home/ubuntu/Desktop/Project/DmGennie.in/server/awsServer.js)).

---

## 1. Base URLs & Environments

| Deployment Mode | Base URL | Notes |
| :--- | :--- | :--- |
| **Vercel (Same-Origin)** | `https://dmgennie.in` | Frontend and `api/*.js` share one origin (`VITE_API_BASE_URL` unset) |
| **AWS Backend (Split)** | `https://api.dmgennie.in` | Run via `npm run start:aws`; frontend sets `VITE_API_BASE_URL` |
| **Local Development** | `http://localhost:3000` | Run via `npm run start:aws` |

---

## 2. Authentication & Webhook Verification

* **User Endpoints:** Require `Authorization: Bearer <supabase_access_token>` header.
* **Admin Endpoints (`/api/admin*`):** Require a valid Bearer token **and** `role === 'admin'` in `user_roles` / `app_metadata`.
* **Meta Webhooks (`/api/webhook`):** Verified via `X-Hub-Signature-256` (`sha256=<hmac>`) against `INSTAGRAM_CLIENT_SECRET` or `META_APP_SECRET`.
* **Meta Compliance Callbacks (`/api/meta/*`):** Verified via Meta's `signed_request` (`HMAC-SHA256`).
* **Razorpay Webhook (`/api/billing/webhook`):** Verified via `x-razorpay-signature` (`HMAC-SHA256` with `RAZORPAY_WEBHOOK_SECRET`).
* **Dodo Payments Webhook (`/api/billing/dodo-webhook`):** Verified via Standard Webhooks headers (`webhook-id`, `webhook-timestamp`, `webhook-signature` with `DODO_PAYMENTS_WEBHOOK_KEY`).

---

## 3. Health & Session

### `GET /health` | `GET /api/health`
AWS load balancer / ECS health check (no auth required).
* **Response `200`:** `{ "ok": true, "service": "dmgennie-api" }`

### `GET /api/session`
Returns the requester's detected 2-letter country code from edge headers (`x-vercel-ip-country`, `cloudfront-viewer-country`, `cf-ipcountry`).
* **Auth:** None
* **Response `200`:** `{ "country": "IN" }`

---

## 4. User Profile & Settings

### `GET /api/me`
Returns the authenticated user's profile, role (`user` | `admin`), subscription plan, and status.
* **Auth:** Bearer Token
* **Response `200`:** `{ "user": { "id", "email", "name" }, "role": "user", "plan": "starter", "planName": "Starter", "subscriptionStatus": "inactive", ... }`

### `DELETE /api/me`
Permanently deletes the authenticated user's data (`triggers`, `flows`, `activity_log`, `user_roles`, `user_settings`) and Supabase Auth user.
* **Auth:** Bearer Token
* **Body:** `{ "password": "..." }` (email/password accounts) **or** `{ "confirm": "user@example.com" }` (OAuth accounts)
* **Response `200`:** `{ "success": true }`

### `GET /api/settings` *(or `GET /api/me?action=settings`)*
Returns the user's bot and Instagram connection settings.
* **Auth:** Bearer Token
* **Response `200`:** `{ "botEnabled", "instagramAccountId", "instagramHandle", "instagramConnectionStatus", "successPublicReply", "fallbackPublicReply", "replyDelay", "timezone" }`

### `PUT /api/settings` *(or `PUT /api/me?action=settings`)*
Updates user-editable preferences.
* **Auth:** Bearer Token
* **Body (partial allowed):** `{ "botEnabled": true, "instagramHandle": "@...", "successPublicReply": "Sent you a DM!", "fallbackPublicReply": "...", "replyDelay": 0, "timezone": "Asia/Kolkata" }`
* **Response `200`:** Updated settings object.

---

## 5. Instagram OAuth, Graph & Meta Compliance

### `GET /api/auth/instagram` *(or `GET /api/auth?action=instagram`)*
Generates the Instagram Business Login authorization URL with HMAC-signed `state`.
* **Auth:** Bearer Token
* **Scopes Requested:** `instagram_business_basic`, `instagram_business_manage_comments`, `instagram_business_manage_messages`
* **Response `200`:** `{ "url": "https://www.instagram.com/oauth/authorize?..." }`

### `GET /auth/instagram/callback` *(or `GET /api/auth?action=callback`)*
OAuth callback from Meta. Exchanges `code` for a 60-day long-lived token, fetches the Instagram profile, saves to `user_settings`, subscribes the account to `comments,messages` webhooks, and redirects to `${FRONTEND_URL}/dashboard/settings?tab=instagram&connected=true`.

### `POST /api/auth/instagram/disconnect`
Clears stored Instagram tokens and marks the account `disconnected`.
* **Auth:** Bearer Token
* **Response `200`:** `{ "success": true }`

### `GET /api/instagram/profile`
Fetches (and refreshes if within 14 days of expiry) the connected Instagram Professional profile.
* **Auth:** Bearer Token

### `GET /api/instagram/media`
Fetches recent posts/reels and active stories for the connected Instagram account.
* **Auth:** Bearer Token
* **Response `200`:** `{ "connected": true, "posts": [...], "stories": [...] }`

### `POST /api/meta/data-deletion`
Meta Data Deletion Request callback. Verifies `signed_request`, revokes/clears stored Instagram data for `payload.user_id`, and returns a confirmation URL and code.
* **Auth:** Meta `signed_request`
* **Response `200`:** `{ "url": "https://dmgennie.in/delete-data?code=<hex>", "confirmation_code": "<hex>" }`

### `POST /api/meta/deauthorize`
Meta Deauthorize callback. Verifies `signed_request` and disconnects the user's Instagram account.
* **Auth:** Meta `signed_request`
* **Response `200`:** `{ "success": true }`

---

## 6. Meta Instagram Webhook

### `GET /webhook` | `GET /api/webhook`
Meta webhook verification challenge. Validates `hub.mode === 'subscribe'` and `hub.verify_token === WEBHOOK_VERIFY_TOKEN`, returning `hub.challenge`.

### `POST /webhook` | `POST /api/webhook`
Receives real-time `comments` and `messaging` events from Meta.
* Verifies `X-Hub-Signature-256` over raw request bytes.
* Matches against enabled `triggers` and `flows` (with self-comment protection, optional `mediaId` targeting, plan DM limits, and 700/hr rate-limit guard).
* Sends private DM / public reply via Graph API `v25.0` and increments atomic usage counters.
* **Response `200`:** `EVENT_RECEIVED`

---

## 7. Automations (Triggers & Visual Flows)

### Keyword Triggers (`/api/triggers`)
* **Auth:** Bearer Token
* `GET /api/triggers` — List user's keyword triggers.
* `POST /api/triggers` — Create trigger (`{ keyword, replyMessage, triggerType }`). Enforces combined `triggers + flows` limit and Pro-feature gating.
* `PUT /api/triggers?id=<uuid>` *(or `/api/triggers/:id`)* — Update trigger (`{ keyword, replyMessage, enabled, triggerType }`). Enforces Pro-feature gating.
* `DELETE /api/triggers?id=<uuid>` *(or `/api/triggers/:id`)* — Delete trigger.

### Visual Flows (`/api/flows`)
* **Auth:** Bearer Token
* `GET /api/flows` — List user's flow summaries.
* `GET /api/flows?id=<uuid>` — Get full flow including `graph: { nodes, edges }`.
* `POST /api/flows` — Create flow (`{ name, enabled, triggerType, graph }`). Enforces combined `triggers + flows` limit.
* `PUT /api/flows?id=<uuid>` — Update flow.
* `DELETE /api/flows?id=<uuid>` — Delete flow.

---

## 8. Dashboard, Contacts & Activity

* **Auth:** Bearer Token
* `GET /api/dashboard` *(or `GET /api/dashboard/metrics`)* — Returns stats, monthly/daily usage, plan limits, and subscription state.
* `GET /api/contacts` — Returns contacts list and metrics.
* `GET /api/contacts?action=export` — Downloads formula-sanitized CSV of contacts (**Pro required**).
* `GET /api/activity` — Returns latest 200 activity log entries for the user.

---

## 9. Billing (Razorpay for India + Dodo Payments for International)

Currency and gateway are resolved server-side from geo headers (`IN` → `INR` + `razorpay`; non-`IN` → `USD` + `dodo`).

### `GET /api/billing?action=pricing`
Returns geo-detected `country`, `currency`, `gateway` (`razorpay` | `dodo`), plan pricing, and Pro intro-offer eligibility.
* **Auth:** Optional Bearer Token

### `POST /api/billing?action=checkout`
Creates a subscription checkout on the appropriate gateway.
* **Auth:** Bearer Token
* **Body:** `{ "plan": "pro", "billingCycle": "monthly" | "annual", "currency": "INR" | "USD" }`
* **Response `200` (India / Razorpay):** `{ "gateway": "razorpay", "subscriptionId": "sub_...", "checkoutUrl": "...", "introOfferApplied": true }`
* **Response `200` (Global / Dodo):** `{ "gateway": "dodo", "sessionId": "...", "checkoutUrl": "https://checkout.dodopayments.com/...", "introOfferApplied": false }`

### `POST /api/billing?action=verify`
Verifies payment completion and activates Pro (`dm_limit = 20000`).
* **Auth:** Bearer Token
* **Body (Razorpay):** `{ "gateway": "razorpay", "razorpay_payment_id", "razorpay_subscription_id", "razorpay_signature" }`
* **Body (Dodo):** `{ "gateway": "dodo", "session_id": "..." }`
* **Response `200`:** `{ "verified": true, "gateway": "razorpay" | "dodo", "plan": "pro", "dmLimit": 20000 }`

### `POST /api/billing?action=cancel`
Cancels the user's active Razorpay or Dodo Payments subscription and updates plan status to `cancelled`.
* **Auth:** Bearer Token
* **Response `200`:** `{ "success": true, "status": "cancelled" }`

### `POST /api/billing/webhook`
Razorpay webhook listener (`subscription.charged`, `payment.captured`, `payment.failed`, `subscription.cancelled`, `subscription.expired`).

### `POST /api/billing/dodo-webhook`
Dodo Payments webhook listener (`subscription.active`, `subscription.renewed`, `payment.succeeded`, `payment.failed`, `subscription.cancelled`, `subscription.expired`).

---

## 10. Super Admin (`/api/admin`)

All endpoints require Bearer Token with `role === 'admin'`.

* `GET /api/admin?action=overview` — Platform totals (`users`, `activeUsers`, `totalTriggers`, `totalFlows`, `dmsSent`, `revenueInr`, `revenueUsd`, `razorpaySubscribers`, `dodoSubscribers`), `subscribers`, `recentSignups`, `recentActivity`.
* `GET /api/admin?action=users&page=1&limit=50&search=...` — Paginated user list with plan, gateway, role, and usage.
* `PUT /api/admin?action=users` — Update user:
  * `{ "userId", "action": "suspend" | "activate" }` (blocks self-suspend)
  * `{ "userId", "action": "plan", "plan": "pro" | "starter" }` (syncs `dm_limit`)
  * `{ "userId", "action": "role", "role": "admin" | "user" }` (blocks self-demotion)
  * `{ "userId", "action": "subscriptionStatus", "status": "active" | "inactive" | "cancelled" | "expired" | "payment_pending" }`
* `GET /api/admin?action=automations&page=1&limit=50&search=...` — Paginated list of both `Trigger` and `Flow` automations.
* `PUT /api/admin?action=automations` — Pause/resume any trigger or flow (`{ "id", "kind": "Trigger" | "Flow", "enabled": boolean }`).
* `GET /api/admin?action=contacts&page=1&limit=50&search=...` — Paginated, deduplicated contacts with interaction counts.

