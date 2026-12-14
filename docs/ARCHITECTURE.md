# Architecture

_Baseline: `main` at `d07b077`, reviewed 2026-08-13._

## System Context

```mermaid
flowchart LR
    Patient["Patient / public visitor"] --> Frontend["Static frontend<br/>HTML, CSS, vanilla JS"]
    Staff["Staff / manager / superadmin"] --> Admin["Admin portal<br/>frontend/admin.html"]
    Frontend --> API["Express REST API<br/>Railway"]
    Admin --> API
    API --> DB["MySQL"]
    API --> Uploads["Persistent image storage"]
    API --> Email["SMTP / Resend email services"]
    API --> GSC["Google Search Console API"]
    Frontend --> Analytics["First-party performance events"]
```

The public frontend and admin portal are static browser applications. They call the same REST API. The backend owns validation, authorization, database access, email, uploads, and performance reporting.

## Repository Map

| Path | Responsibility |
|---|---|
| `frontend/*.html` | Public, authentication, and admin entry pages |
| `frontend/js/main.js` | Shared public navigation/header/footer behavior and dynamic service navigation |
| `frontend/js/api.js` | Shared API base selection, request wrapper, and public/authenticated clients |
| `frontend/admin.js` | Current production admin dashboard bundle |
| `frontend/js/admin.js` | Older unused admin implementation; audit before removal |
| `frontend/css/` | Page and shared styles; `admin-upgrades.css` is the largest admin override layer |
| `frontend/images/` | Static brand/media assets plus locally stored upload content |
| `backend/server.js` | Express application composition, middleware, route mounting, static images, health check, and startup |
| `backend/db.js` | MySQL pool, production-required settings, and optional TLS |
| `backend/middleware/` | JWT, active-account, and role enforcement |
| `backend/routes/` | Public and protected API route families |
| `backend/services/` | Email and Google Search Console integrations |
| `backend/config/uploadStorage.js` | Persistent/local upload-root selection |
| `backend/schema.sql` | Legacy base schema and seed data; not a complete current production baseline |
| `database/` | Incremental operational migrations |
| `backend/migrations/` | Services V2 and community activity migrations |
| `scripts/check-project.js` | Dependency-free repository checks |

## Frontend

The frontend is a static multi-page application, not a bundled SPA. Most public pages load `frontend/js/main.js`. Pages that need data also load `frontend/js/api.js` and a page-specific script.

The homepage (`frontend/index.html`, `frontend/css/home.css`, `frontend/js/home.js`)
keeps the shared header and footer from `main.js`. Its service list and hero care
chips are filled from `/api/service-categories` by `home.js`, never hardcoded. The
promotion slider is filled by `home.js` from the active promotions in
`/api/promotions` (by `sort_order`, then id) whose `show_on_homepage` is 1;
staff manage both flags in admin → Promotions (`is_active` = on `/promotions`,
the Homepage switch = also on the homepage, via
`PATCH /api/promotions/:id/homepage`). `show_on_homepage` comes from
`database/09_promotion_homepage_flag.sql`; until it runs, the API leaves the
field out and every active promotion shows on the homepage. Slides change every 3 seconds; rotation pauses on hover/focus, when
the tab is hidden, with the pause button, and does not start for
reduced-motion visitors. The announcement bar shows the first promotion. Both
stay hidden when no promotion is active. Details are one line per checklist item; CTA links may be site paths
(`/appointment`) or `https://` links, anything else falls back to `/promotions`.

The old `/promo` Beyond Physical Health campaign page was retired. Printed QR
codes still point at `/promo`, so `frontend/_redirects` (Cloudflare Pages) sends
`/promo` and `/promo.html` to `/promotions` with a 301. Keep that file. The
campaign images in `frontend/images/promo/` are kept for old shared links.

The public KP Content OS surface is intentionally static and secret-free:

- `frontend/kp-content-os.html` explains the restricted workspace and its
  read-only TikTok, no-patient-data and medical-review boundaries.
- `frontend/kp-content-os-terms.html` publishes the applicable workplace terms.
- `frontend/kp-content-os-privacy.html` publishes the data-handling notice in
  English and Bahasa Melayu.
- `frontend/css/kp-content-os.css` contains the shared product/policy layout.
- `frontend/js/main.js` exposes all three pages directly in the shared footer.

These public pages do not connect to TikTok, expose the restricted KP Content
OS application or contain credentials. OAuth and account data remain inside the
separate restricted KP Content OS service.

The API base is selected at runtime:

- localhost/127.0.0.1 uses `http://localhost:4000/api`;
- other hosts use the Railway production API;
- `window.KP_API_BASE` can override both before `api.js` loads.

Important consequences:

- local frontend origin must be included in backend CORS settings;
- production API URL changes require a coordinated frontend update or injected override;
- static asset changes may need cache-version updates in HTML;
- DOM rendering must escape database/user content before using HTML sinks.

### Admin portal

`frontend/admin.html` loads:

1. `frontend/js/api.js`;
2. Chart.js from jsDelivr;
3. SheetJS from its CDN;
4. `frontend/admin.js`.

The admin bundle stores its JWT in `sessionStorage` and exposes modules based on a browser-side role map. Server middleware remains the real authorization boundary.

`frontend/js/admin-booking-alerts.js` polls `GET /api/bookings?page=1&limit=10`
every 30 seconds after login and plays a Web Audio chime for bookings newer than
the last one seen. Each open dashboard adds about 30 requests per 15 minutes
against the general API rate limit (500 per IP per 15 minutes).

The Bookings tab is rendered by `frontend/js/admin-bookings-inbox.js`
(loaded before `admin.js`, exposes `window.KPBookingsInbox`). Its day calendar
combines the public `GET /api/bookings/availability` with the branch-scoped
`GET /api/bookings?branch=&date=` list. Booking slot rules (30-minute slots,
per-branch hours, 90-day window, race-safe insert with a branch row lock) live
in `backend/services/bookingSlots.js` and `backend/routes/bookings.js`.

The staff login offers username/password and Google Identity Services. Both
Google signup and login post the browser-issued credential to `/api/auth/google`
for server-side verification. Successful login still enters the existing admin
flow, which loads `/api/admin-users/me` and applies the database account role;
public-signup configuration never bypasses approval or active-account checks.

## Backend

The backend targets Node.js 24.x and Express 4. `backend/server.js` applies:

- Helmet;
- an explicit CORS allowlist;
- 2 MB JSON/form limits;
- `Cache-Control: no-store` on API responses;
- a general API rate limit;
- a database-backed health check;
- generic 404 and 500 responses.

Route families mounted below `/api`:

- `auth` and signup/account verification;
- `admin-users`;
- `uploads`;
- `doctors`;
- service categories, subcategories, catalog, and services;
- first-party performance and Google Search performance;
- bookings;
- feedback;
- branches, promotions, and activities (mounted by the optional-route helper when files exist).

The database-driven public service sitemap is mounted outside `/api` at
`/sitemap-services.xml`. It contains canonical service-detail URLs for active
services whose category and subcategory are also active, and uses a short
public cache rather than the API-wide `no-store` policy.

Public booking creation treats the MySQL insert as the primary operation. Once
the insert succeeds, the booking route resolves only branch, service, and doctor
display names and attempts a best-effort internal notification through the
shared Resend service. Notification delivery or configuration failures do not
roll back the booking or change its successful API response.

Booking alerts combine the global `BOOKING_NOTIFICATION_EMAILS` list with only
the matching Cheras, Sungai Besi, or Puchong recipient list. Unknown branches
and missing branch-specific configuration fall back to global recipients.

### Authentication and roles

Login issues a JWT with the administrator ID, username, and role. The default lifetime is eight hours. Protected routes should compose:

1. `requireAdmin` to verify the token;
2. `requireActiveAdmin` to reload the account and reject disabled/non-active accounts;
3. a role-specific middleware.

Current roles:

| Role | Intended access |
|---|---|
| `admin` | Bookings and performance |
| `manager` | Admin access plus content/operational management |
| `superadmin` | Manager access plus user approval and role management |

Booking access is also branch-scoped. `backend/services/adminBranchAccess.js`
reads `admin_branch_access` (migration `database/08_admin_branch_access.sql`):
an admin or manager with no rows sees every branch, otherwise only the listed
branches. Superadmins are never restricted. `backend/routes/bookings.js` applies
the scope to the list, summary counts, status updates and deletes (out-of-scope
bookings return 404). Superadmins set the scope through
`PUT /api/admin-users/:id/branches`; the dashboard UI is
`frontend/js/admin-branch-access.js`. If the table is missing, every account is
unrestricted, which matches the behaviour before the migration.

## Data and Storage

Core data areas include branches, doctors, services, service taxonomy, service prices/gallery, bookings, feedback, administrators/password resets, per-admin booking branch access, promotions, community activities/gallery, and website performance events.

The schema history is not yet canonical:

- `backend/schema.sql` creates the original tables and an `admin_users` table;
- current authentication code queries `admins`;
- `database/01_upgrade_schema.sql` creates/extends `admins` and other V2 tables;
- later SQL is split between `database/` and `backend/migrations/`;
- `database/07_booking_gender_identity.sql` hardcodes `USE railway` and is not idempotent.

This prevents a safe claim that a fresh database can be recreated by one documented command. Establishing a versioned baseline and migration runner is the first roadmap item.

Uploads use a Railway volume or `UPLOAD_DIR` in production. Local development writes to `frontend/images/uploads`. Database records store relative URLs. Uploaded files therefore require a backup strategy separate from MySQL backups.

## Deployment

Documented/current signals indicate:

- public domain: `https://klinikputrijaya.com`;
- backend: Railway;
- database: MySQL;
- frontend: documented as Cloudflare Pages, while Firebase configuration remains in the repository.

The frontend hosting source of truth must be confirmed before cleanup or deployment automation. Do not remove Firebase files or change DNS/deployment settings based only on this document.

## Architectural Risks to Address

1. No canonical database baseline or automated migration history.
2. No automated unit/integration/end-to-end tests.
3. Production admin behavior is concentrated in a roughly 13,000-line file.
4. A legacy admin implementation and duplicated/stale assets remain tracked.
5. Many DOM HTML sinks require a deliberate XSS audit.
6. The upload route checks declared MIME type but still needs content-signature validation and active-account authorization review.
7. Static image middleware is mounted twice in `server.js`, including once before Helmet.
8. Frontend deployment configuration is ambiguous between documented Cloudflare Pages and checked-in Firebase files.

See `docs/BASELINE_AUDIT.md` and `ROADMAP.md` for evidence and ordering.
