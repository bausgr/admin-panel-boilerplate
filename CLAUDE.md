# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A boilerplate admin dashboard: an Express + TypeScript server (`src/`) that serves static HTML pages (`public/`) and a JSON API (`/api/*`). Data (users, products, orders) lives in a local PostgreSQL database via Prisma 7. No Vue. Git: private GitHub repo, branches + PRs only. Helmet, rate limiting (Redis store when `REDIS_URL` is set) and CSRF are in `src/lib/security.ts` (see Auth). Deployed on Vercel (see Deploy).

## Commands

- `npm run dev`: start with auto-reload (tsx watch) at http://localhost:3000 (`PORT` overrides).
- `npm run build` then `npm start`: compile to `dist/` and run.
- `npm run typecheck`, `npm run lint`, `npm test` (Vitest, `tests/`). Tests never touch the database: they cover token helpers, `src/lib/http.ts`, security headers/CSRF/rate limiting (`tests/security.test.ts`), and HTTP routing/auth guard/validation via `createApp()` from `src/create-app.ts` (`src/server.ts` default-exports the app for Vercel and listens only when `VERCEL` is unset). DB-backed integration tests would need a separate test database (not set up yet).
- `npm run db:generate` (also runs on `postinstall`), `npm run db:migrate` (`prisma migrate dev`), `npm run db:seed` (wipes and recreates dummy data). Ask Chris before any migrate/db command.
- Node 22 (`.nvmrc`, `engines`).

## Database

- Local PostgreSQL 18, database `admin_panel`. Chris maintains `.env` (`DATABASE_URL`, `DIRECT_URL` for migrations; same value locally). Runtime uses `DATABASE_URL_POOLED || DATABASE_URL` (`src/db.ts`), migrations `DIRECT_URL || DATABASE_URL` (`prisma.config.ts`), matching the Prisma Postgres Vercel integration (there `DATABASE_URL` is direct, `DATABASE_URL_POOLED` pooled). Never read it; `.env.example` holds names only.
- Prisma 7: `prisma/schema.prisma` (User, RefreshToken, Product, Order, OrderItem), `prisma.config.ts` (direct URL, seed command), migrations in `prisma/migrations/`. The `prisma-client` generator writes to `src/generated/prisma` (gitignored, ESM, `.js` import extensions); import from `./generated/prisma/client.js`.
- `src/db.ts` exports the shared `prisma` client (PrismaPg driver adapter).
- `prisma/seed.ts`: deterministic dummy data (22 users with join dates over the past year, 15 products, 150 orders weighted toward recent months; seeded orders are `#3200`+ and don't touch stock). Admin login `admin@example.com` / `admin123` (argon2id via `@node-rs/argon2`; the `argon2` package needs C++ build tools that are not installed). Customers and staff have no password.

## Layout

- `src/create-app.ts` (`createApp()`) + `src/server.ts` (the only Vercel entry point: Vercel treats any `src/app|index|server.ts` importing express as one, so keep that name free): Express app (JSON body, cookie-parser; body-parser 4xx errors answer 400 JSON). Serves `public/` statically (local only: on Vercel the CDN serves `public/`, so page headers come from `vercel.json`); `GET /api/health`; auth routes under `/api/auth`; unknown `/api/*` → JSON 404; JSON 500 error handler.
- `public/index.html` (sign-in) → `POST /api/auth/login`, then `dashboard.html`. Shows the server's error on failure; fetches `/api/auth/me` first if the `csrf_token` cookie is missing (the CDN doesn't set it); skips to the dashboard if already signed in. The "demo" button is hidden until `GET /api/auth/demo` returns the seeded login (`demoLoginEnabled()`: opt-in `DEMO_LOGIN=true`, in local `.env` and on Preview; never when `NODE_ENV` or `VERCEL_ENV` is production), so the password is not in the HTML.
- `public/js/auth.js`: shared browser helpers for signed-in pages: `apiFetch` (on 401 calls `/api/auth/refresh` once and retries, else redirects to sign-in), `requireSession()` (fills `data-user-name|first-name|initials|role` elements, un-hides the `invisible` body, wires `#logoutForm`). Every signed-in page loads it and calls `requireSession()`; use `apiFetch` for API calls.
- Signed-in page structure: `<body data-page="X" class="invisible ...">` with `<div id="sidebar-slot">` and `<div id="header-slot">`, then scripts `js/layout.js` (renders sidebar/top bar/profile menu, marks `data-page` nav item active, mobile off-canvas + Escape), `js/auth.js`, `js/ui.js` (`esc`, `badge`, `formatDate/Money`, `toast` into `#toast`, `readError`, `showFieldErrors` via `[data-field-error=name]`, `renderPagination`, `confirmDialog`, `debounce`). Nav items live in `NAV` in layout.js. Always `esc()` API values put into innerHTML.
- `public/users.html` + `src/users/routes.ts` (`/api/users`): list (search, role, status, pagination), create, edit (PATCH, password optional), delete. Admin-only. Never returns `passwordHash`. Admins can't demote/deactivate/delete themselves; users with orders can't be deleted (409, set inactive instead). Password change/deactivation revokes that user's refresh tokens.
- `public/products.html` + `src/products/routes.ts` (`/api/products`): list (search name/SKU, status, `sellable=true` for active in-stock items), create, edit, delete. SKU stored uppercase and unique; price is `Decimal(10,2)` (returned as a string); products used in orders can't be deleted (409, archive instead).
- `src/lib/http.ts`: `blankToUndefined` (use with `z.preprocess` before `z.coerce.number()` so blank form fields aren't 0), `isUniqueError`/`isNotFound` (Prisma P2002/P2025), `idParam`, `listQuery` (search/page/pageSize), `pageInfo`. Zod 4 note: `.partial()` keeps `.default()`s, so PATCH schemas must be built from a defaults-free base.
- `public/orders.html` + `src/orders/routes.ts` (`/api/orders`): list (search number/customer, status, `?status=` in the page URL preselects the filter), details dialog with status change, new-order dialog (active customer + product lines), delete. Server sets prices from the products table, merges duplicate lines, decrements stock with a conditional update inside a transaction (409 if not enough), numbers new orders `#(4000+id)`. Cancelling or deleting a non-cancelled order restocks; cancelled orders can't be reopened.
- `src/stats/routes.ts`: `GET /api/stats/dashboard` (KPIs for the last 30 days vs the previous 30, 12-month revenue via `$queryRaw` tagged template, top 4 products by revenue, 5 recent orders; revenue = PAID + SHIPPED) and `GET /api/stats/badges` (pending order count for the sidebar badge, filled by `refreshBadge()` in auth.js).
- `public/dashboard.html`: renders everything from `/api/stats/dashboard` (no sample data left in the page). Shell from layout.js. Sidebar is off-canvas with a backdrop below the `lg` breakpoint and a static column at `lg+`; Escape closes the sidebar and profile menu. The revenue bar chart, top products and recent-orders table are rendered by the inline script from the API response (no chart library); only the month labels are hardcoded.
- `legacy/index.html` / `legacy/dashboard.html`: the original (pre-v2) pages, kept for comparison only. Not served.

When changing a page in `public/`, keep the pages consistent with each other.

## Auth

- `src/auth/routes.ts`: `POST /login` (Zod-validated; only ACTIVE ADMIN users; same error for every failure), `POST /refresh` (rotates the refresh token; reuse of a revoked token revokes all of that user's tokens), `POST /logout` (revokes), `GET /me`.
- `src/auth/tokens.ts`: access token = HS256 JWT (`JWT_SECRET`), 15 min, cookie `access_token` (path `/`). Refresh token = random 32 bytes, stored as SHA-256 in `RefreshToken`, cookie `refresh_token` (path `/api/auth`), 7 days or 30 with "remember me" (session cookie without it). Cookies are httpOnly, SameSite=Lax, Secure in production.
- `src/auth/middleware.ts`: `requireAuth` (verifies the JWT, then loads the user from the DB so deactivation/role changes apply immediately; sets `req.user`) and `requireAdmin`. Put both on every data API route.
- Refresh rotation revokes with a conditional `updateMany` so concurrent reuse is detected; login always runs argon2 (dummy hash for unknown emails). JWT has issuer/audience; `JWT_SECRET` must be ≥32 chars. The seed refuses to run with `NODE_ENV=production`.
- Known limits: pages in `public/` are static and only hidden client-side; all real data must come from protected API routes. The demo endpoint exposes the seeded admin login (local dev and Preview only).
- `src/lib/security.ts`, wired in `createApp()` in this order: `securityHeaders()` (helmet; CSP allows only `cdn.tailwindcss.com`, Google Fonts, cdnjs; `'unsafe-inline'` for script/style because pages have inline scripts and the Tailwind Play CDN injects styles; `upgrade-insecure-requests` only in production), limiters (`/api` 300/min, login 10 per 15 min, refresh 30/min; JSON 429), `Cache-Control: no-store` on `/api`, then body parser and cookie-parser, `issueCsrfCookie` (readable `csrf_token` cookie, 43-char base64url, on every response including static pages; a cookie in any other format is replaced), and `csrfProtection` on `/api`: POST/PATCH/PUT/DELETE need an `X-CSRF-Token` header equal to the cookie plus a same-origin `Origin` / `Sec-Fetch-Site` (403 otherwise). Limiters run before body parsing and the CSRF check on purpose, so malformed and forged requests are counted. Tests must use a 43-char token. The CSP blocks inline event-handler attributes (`onclick=`, `onsubmit=` ...; helmet's `script-src-attr 'none'`): attach listeners in script instead.
- Browser side: `csrfHeaders()` / `withCsrf()` in `public/js/auth.js` (and an inline copy in `index.html`, which doesn't load auth.js). Any new `fetch` that changes data must go through `apiFetch`, or the request gets 403.
- Rate limits: `createLimiter({ name, ... })` uses `rate-limit-redis` over one shared node-redis client when `REDIS_URL` (or `KV_URL`) is set, keys prefixed `rl:<name>:`; without it the in-memory store (local/tests), and startup throws when `NODE_ENV=production` or `VERCEL` is set, unless `RATE_LIMIT_STORE=memory` opts out explicitly (logs a warning; per-instance limits that reset on cold starts; the current private demo deployment uses this, real client deployments should use Redis). The client fails fast (no offline queue, 2 s connect/command timeouts, gives up reconnecting after 3 tries). Redis errors fail closed (500). `trust proxy` is 1 only when `VERCEL` is set (Vercel overwrites X-Forwarded-For); off elsewhere.
- TODO: tighten the CSP once Tailwind is built locally and inline scripts move to files.

## Deploy (Vercel)

- Git-only deploys from the GitHub repo; Express zero-config picks up `src/server.ts`. `vercel.json` repeats helmet's headers for the CDN-served pages (all paths except `/api/`) (a test keeps its CSP equal to helmet's). If you change the CSP in `security.ts`, update `vercel.json` too.
- Build: `vercel-build` runs `prisma migrate deploy` only when `VERCEL_ENV=production`, then `tsc`. Preview databases are migrated/seeded by Chris from his machine.
- Env vars (dashboard, secret): Prisma Postgres (separate databases for Production and Preview), Upstash Redis (`REDIS_URL`) or `RATE_LIMIT_STORE=memory` (current demo), `JWT_SECRET` per environment, `DEMO_LOGIN=true` on Preview only.

## Shared page conventions

- Front-end dependencies are CDN-only: Tailwind Play CDN (`cdn.tailwindcss.com`), Inter from Google Fonts, Font Awesome 6.6.0 from cdnjs.
- Each page repeats the same inline `tailwind.config`: Inter as `font-sans` and a `brand` indigo palette (`brand-50/100/500/600/700`). If you change the theme, update it in every page.
- Palette is `slate` neutrals plus `brand`; status badges use emerald/amber/slate/rose with `ring-1 ring-inset`.
- Active nav item is marked with `aria-current="page"` (styled by the `.nav-link[aria-current='page']` rule), not a class. Interactive controls carry ARIA attributes (`aria-expanded`, `aria-label`); keep them updated in JS.
- Copyright/sample dates are 2026.

## Previews

`previews/` holds screenshots of the pages against the running server with seeded data: `index-v2-desktop/phone`, `dashboard-v2-desktop/phone/phone-menu` (file names keep their original `-v2` names), and `users-`, `products-`, `orders-desktop.png` (desktop 1440×900, phone 390×844). Regenerate after visual changes, keeping the same names. The `playwright` npm package isn't installed locally; the Playwright MCP browser tools work (delete the `.playwright-mcp/` folder they leave behind).
