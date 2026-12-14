# Klinik Putrijaya Website — PROJECT.md

_Last reviewed against `main` at `d07b077`: 2026-08-13_

## Purpose

Klinik Putrijaya public website and internal staff admin portal.

## Production stack

- Frontend: static multi-page HTML/CSS/vanilla JavaScript
- Frontend hosting: Cloudflare Pages
- Backend: Node.js + Express
- Database: MySQL
- Backend hosting: Railway
- Production domain: https://klinikputrijaya.com
- Production API currently referenced by the frontend: `https://backend-production-d730.up.railway.app/api`
- Backend package name: `klinik-putrijaya-backend`
- Backend entry point: `backend/server.js`
- Node engine declared by backend: `24.x`

## Confirmed backend packages

Current `backend/package.json` includes:

- `express`
- `mysql2`
- `jsonwebtoken`
- `bcryptjs`
- `cors`
- `helmet`
- `express-rate-limit`
- `multer`
- `dotenv`
- `nodemailer`
- `resend`
- Google auth/API libraries

## Confirmed API route families

Mounted in `backend/server.js`:

- `/api/auth`
- `/api/admin-users`
- `/api/uploads`
- `/api/doctors`
- `/api/service-categories`
- `/api/service-subcategories`
- `/api/service-catalog`
- `/api/services`
- `/api/performance/google-search`
- `/api/performance`
- `/api/bookings`
- `/api/feedback`

Optional route files are mounted when present for:

- `/api/branches`
- `/api/promotions`
- `/api/activities`

Public backend resources mounted outside `/api` include:

- `/sitemap-services.xml` — database-driven XML sitemap for active public service pages

## Confirmed application-level protections already present

`backend/server.js` currently includes:

- `helmet()` security headers
- explicit CORS configuration based on environment variables
- `app.disable('x-powered-by')`
- production `trust proxy`
- JSON/form body limits of 2 MB
- `Cache-Control: no-store` for `/api`
- general API rate limiting
- generic API 404 response
- generic 500 response to clients
- database health check at `/api/health`

These are useful controls but do not replace the dedicated Endgame Security Pass.

Public booking creation saves the booking first, then attempts a best-effort
internal Resend notification to global `BOOKING_NOTIFICATION_EMAILS` recipients
plus recipients configured for the selected branch. Notification failure does
not roll back the booking or change the successful API response.

## Public website structure

Known public pages include:

- `/`
- `/about`
- `/branches`
- `/cheras`
- `/sungai-besi`
- `/puchong`
- `/doctors`
- `/services`
- `/service-detail`
- `/promotions`
- `/promo` (retired campaign page; `frontend/_redirects` sends it to `/promotions` so printed QR codes still work)
- `/activities`
- `/little-shield`
- `/feedback`
- `/appointment`
- `/kp-content-os`
- `/kp-content-os-terms`
- `/kp-content-os-privacy`

The shared public navigation is generated from `frontend/js/main.js`.

The shared footer links directly to the public KP Content OS product, terms and
privacy pages. These pages identify AMAZ LEGACY SDN. BHD. as the operator,
publish the privacy notice in English and Bahasa Melayu, and document the
read-only TikTok, no-patient-data and medical-review boundaries used by the
restricted KP Content OS workspace.

Current shared navigation structure:

- Home
- About
  - About Us
  - Our Branches
  - Resident Doctors
- Services
  - dynamically hydrated from `/api/service-categories`
- Promotions
- Community
  - Activities & CSR
  - Little Shield Programme
  - Patient Feedback
- Contact Us

## Service architecture

Service categories are database-driven rather than hardcoded in the public navigation.

`frontend/js/main.js` fetches `/api/service-categories`, filters active categories, sorts by `sort_order` and name, then builds service links using the category slug.

## Admin system

Known admin entry points:

- `/admin`
- `/admin-approvals`

The staff login supports username/password and Google Identity Services. Google
credentials are verified by the existing `/api/auth/google` backend route, and
dashboard roles are resolved from the authenticated `/api/admin-users/me`
profile rather than frontend or Google-provided role data.

Known operational areas developed in the project include:

- authentication
- bookings
- performance
- feedback
- doctors
- services
- Service Setup / taxonomy
- promotions
- activities
- user management / approvals
- uploads

Role decisions previously established:

- Admin / CA: operational access focused on bookings/performance
- Manager: management-level operational modules
- Superadmin: privileged management including users/approvals

Server-side authorization is the real security boundary. Hiding a button or tab in frontend JavaScript is UX only.

Booking access can be limited per branch. A superadmin picks branches for an
admin or manager account in User Management (stored in `admin_branch_access`,
migration `database/08_admin_branch_access.sql`). An account with no branches
assigned sees every branch; superadmins always see every branch. The bookings
API filters the list, summary counts, status updates and deletes by the
account's branches, and returns 404 for bookings outside them. The Performance
tab's aggregate booking counts are not branch-limited.

New-booking alerts: while the admin dashboard is open (any tab, even
minimised), it checks the bookings API every 30 seconds. A new booking then:
- shows a pulsing banner in the top bar ("New appointment request waiting",
  reference · branch · date/time only) with "View" and "OK, seen it";
- plays a chime (Web Audio, no sound file) on every check until someone
  clicks "OK, seen it" or "View";
- flashes the tab title ("(n) 🔔 New booking!") and puts a red dot on the tab
  icon while the page is not in front;
- shows a desktop pop-up (browser Notification) when the page is not in
  front, once staff click "Pop-up alerts: Turn on" and allow it.
A waiting booking stops nagging by itself once its status is no longer
pending (a colleague handled it). It uses the normal branch-scoped list, so
branch-limited staff are only alerted about their branches. Browsers block
sound until the user clicks or types on the page; the banner then offers
"Turn on sound". Sound can be muted with the "Sound alerts" toggle (saved
per browser). Alerts live only in that browser tab: two open dashboards on
one PC both chime. Code: `frontend/js/admin-booking-alerts.js`.

Booking time slots: patients pick a 30-minute slot from a dropdown instead of
typing a time. Slot hours per branch live in `backend/services/bookingSlots.js`
(Cheras 08:00-23:00, last slot 22:30; Sungai Besi and Puchong 08:00-22:00,
last slot 21:30; other branches default to 08:00-22:00). One active booking per
branch, date and slot; cancelled bookings free the slot. Dates run from today
to 90 days ahead (Asia/Kuala_Lumpur). `GET /api/bookings/availability?branch_id=&date=`
returns only times and availability, no patient data. `POST /api/bookings`
locks the branch row (`SELECT ... FOR UPDATE`) inside a transaction before
checking the slot, so two patients cannot take the same slot; the loser gets
409. No schema change was needed. Changing a branch's hours means editing
`BRANCH_HOURS` in that file.

Admin Bookings tab is an inbox: Pending / Today / All tabs and filters, a list
on the left and the selected booking's details and actions on the right
(stacked on mobile), plus a small day calendar below with branch and day
controls showing each slot as free, booked or passed. Code:
`frontend/js/admin-bookings-inbox.js` and `frontend/css/admin-bookings-inbox.css`;
`admin.js` only passes in shared helpers via `bookingsInboxDeps()`.

Staff dashboard look ("Style 2"): warm off-white canvas, white rounded panels,
black pill buttons, Inter Tight headings. The login is two panels (branded
duotone clinic photo + white form card) in `frontend/css/admin-login.css`. The
dashboard skin lives in `frontend/css/admin-theme.css`, loaded last on
`admin.html` so it can restyle rules spread across `admin.css` and
`admin-upgrades.css`; put new dashboard look-and-feel rules there. The section
tabs are pills inside the top bar and move to their own scrollable row at
1440px and below.
The other staff pages share the look: signup, forgot-password, reset-password
and verify-account use the same photo panel + card layout
(`frontend/css/admin-auth.css`, `frontend/css/signup.css`), and Admin Approvals
has the dashboard-style top bar and white panels (`frontend/css/admin-approvals.css`).

WhatsApp from the Bookings inbox: the green WhatsApp icon opens wa.me with a
message that follows the booking status (pending = confirm attendance,
confirmed = reminder, completed = thank you, cancelled = offer a new slot).
A pending or confirmed booking whose date has passed gets the "dah lepas, nak
aturkan semula?" message instead, never a confirm or reminder for a past day.
It uses Puan/Encik by gender, the patient's first name (before bin/binti/a/p),
the day as people say it ("hari ni", "esok", "hari Jumaat ni") and no booking
reference. Branch names that already start with "Klinik Putrijaya" are not
doubled. Wording lives in `frontend/js/booking-whatsapp-message.js`.

Promotions have two switches: `is_active` (shown on `/promotions`) and
`show_on_homepage` (also in the homepage slider; needs `is_active`). The
second column comes from `database/09_promotion_homepage_flag.sql`
(default 1). The backend checks for the column, so the site keeps working,
with every active promotion on the homepage, until that migration runs;
the admin switch then answers with a message asking for the update.

## Git / secret hygiene

The repository `.gitignore` currently excludes:

- `.env` files
- `node_modules`
- Google service-account/search-console credential files
- credentials directories
- database/deployment backups
- logs
- editor files
- temporary/backup files

Safe `.env.example` files are explicitly allowed.

## Development conventions

1. Inspect the current repository file before proposing an exact replacement.
2. Prefer editing an existing CSS rule over appending another override.
3. Remove obsolete duplicate CSS/JS once its replacement is verified.
4. Do not change an approved desktop layout when solving a mobile-only problem.
5. Keep horizontal scrolling for wide admin tables inside their table wrapper, never the whole page.
6. Do not hardcode database-driven service categories into public navigation.
7. Run `npm run check --prefix backend` before requesting review; it includes repository-wide syntax/reference/secret-filename checks and `git diff --check`.
8. Increment static asset cache-busting query versions when required.
9. Never paste or commit real `.env` values, patient data, credentials or private keys.

## Source-of-truth rule

This file documents durable architecture and conventions, but current repository code wins if they conflict.

When a durable architecture decision changes, update this file and `MEMORY.md` in the same workstream.

## Ongoing workspace

- Root contributor/Codex instructions: `AGENTS.md`
- Local setup and verification: `docs/DEVELOPMENT.md`
- Architecture and risk map: `docs/ARCHITECTURE.md`
- Baseline findings: `docs/BASELINE_AUDIT.md`
- Prioritized delivery plan: `ROADMAP.md`
- Automated baseline check: `scripts/check-project.js`
- Pull request/main CI: `.github/workflows/project-checks.yml`

Known P0 limitation: the current SQL files do not yet provide a canonical, automatically tracked fresh-database build. Do not represent `backend/schema.sql` alone as the current production schema.
