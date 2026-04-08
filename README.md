# Vaagay Farm Fresh E-Commerce

Production-focused full-stack e-commerce platform for an edible oil business in Tamil Nadu.

## Stack

- Frontend: React + TypeScript + Vite
- Backend: Node.js + Express + TypeScript
- Database: MongoDB + Prisma ORM
- Payments: Razorpay (to be integrated in later steps)

## Monorepo Layout

- `apps/web` React storefront + admin UI
- `apps/api` REST API, auth, orders, payments, notifications

## Quick Start

1. Install dependencies:
   - `npm install`
2. Configure environment:
   - copy `apps/api/.env.example` to `apps/api/.env`
   - copy `apps/web/.env.example` to `apps/web/.env`
3. Generate Prisma client:
   - `npm run prisma:generate -w apps/api`
4. Sync database schema:
   - `npm run prisma:migrate -w apps/api`
5. Create first admin user:
   - `npm run create-admin -w apps/api -- --email=admin@example.com --name="Owner" --password="StrongPass123"`
6. Start web:
   - `npm run dev:web`
7. Start API:
   - `npm run dev:api`

## Production Deployment (Docker)

1. Create production env file:
   - copy `.env.production.example` to `.env.production`
2. Build and run containers:
   - `npm run deploy:up`
3. Sync DB schema in API container:
   - `npm run deploy:migrate`
4. Create admin user:
   - `docker compose --env-file .env.production exec api npm run create-admin -w apps/api -- --email=admin@example.com --name="Owner" --password="StrongPass123"`
5. Access app:
   - `http://localhost`

## Go-Live Automation

- Preflight checks (can run before installing Docker):
  - `powershell -ExecutionPolicy Bypass -File scripts/preflight.ps1 -EnvFile .env.production`
- Prepare env secrets/placeholders:
  - `powershell -ExecutionPolicy Bypass -File scripts/prepare-env.ps1 -EnvFile .env.production`
- Full bootstrap:
  - `powershell -ExecutionPolicy Bypass -File scripts/go-live.ps1 -EnvFile .env.production -AdminEmail admin@example.com -AdminName "Owner" -AdminPassword "StrongPass123"`
- Smoke tests:
  - `powershell -ExecutionPolicy Bypass -File scripts/smoke-tests.ps1`
  - Optional admin checks: `powershell -ExecutionPolicy Bypass -File scripts/smoke-tests.ps1 -AdminEmail admin@vaagay.com -AdminPassword Admin@12345`
- DB backup:
  - `powershell -ExecutionPolicy Bypass -File scripts/db-backup.ps1 -EnvFile .env.production`
- DB restore:
  - `powershell -ExecutionPolicy Bypass -File scripts/db-restore.ps1 -EnvFile .env.production -BackupFile .\backups\vaagay-YYYYMMDD-HHMMSS.archive.gz`

## Launch Checklist

1. Set live secrets in `.env.production` (JWT, Razorpay live keys, SMTP, WhatsApp token).
2. Configure Razorpay webhook URL to `https://<your-domain>/api/payments/webhook`.
3. Run `scripts/go-live.ps1`.
4. Run `scripts/smoke-tests.ps1`.
5. Test one live payment and one failed payment.
6. Verify invoice download and tracking link display.
7. Validate admin order updates and cancellation/refund flow.
8. Schedule daily backups using `scripts/db-backup.ps1` in Windows Task Scheduler or cron.
9. Enable domain HTTPS at your reverse proxy/load balancer.

## Current Progress

- Step 1 complete: base architecture, secure middleware baseline, and domain data model.
- Step 2 complete:
  - Admin authentication API with JWT + hashed passwords
  - Public product catalog APIs
  - Admin product CRUD APIs
  - Multi-page storefront UI foundation with custom design system
  - Admin login screen wired to API
- Step 3 complete:
  - Cart flow in frontend (add/update/remove, persistent local storage)
  - Checkout page with Tamil Nadu validation
  - Razorpay order creation API (`/api/orders/checkout-intent`)
  - Payment verification endpoint (`/api/payments/verify`)
  - Razorpay webhook endpoint with signature verification (`/api/payments/webhook`)
  - Order success flow after payment verification
- Step 4 complete:
  - Customer order tracking endpoint and UI (`/track-order`)
  - Customer cancellation request flow
  - Admin order management UI (`/admin/orders`)
  - Admin APIs for status update, cancellation decision, refund status, and courier tracking URL
  - GST invoice PDF download endpoint (`/api/orders/track/:orderNumber/invoice`)
  - Invoice record auto-generation after successful payment
  - Email confirmation + WhatsApp owner notifications after payment confirmation
- Step 5 complete:
  - Admin CSRF protection for all admin state-changing API calls (`x-admin-csrf`)
  - Audit logging for admin auth, product mutations, payment verification, and order mutations
  - Readiness endpoint with DB check (`/api/ready`)
  - Request ID header support for tracing (`x-request-id`)
  - Containerized deployment setup: `apps/api/Dockerfile`, `apps/web/Dockerfile`, `apps/web/nginx.conf`, `docker-compose.yml`
- Step 6 complete:
  - Production env separation via `.env.production` and `.env.production.example`
  - Automated go-live bootstrap script (`scripts/go-live.ps1`)
  - Automated smoke test script (`scripts/smoke-tests.ps1`)
  - Database backup and restore scripts (`scripts/db-backup.ps1`, `scripts/db-restore.ps1`)
  - Deployment npm scripts (`deploy:up`, `deploy:migrate`, `deploy:logs`, `deploy:down`)
- Step 7 complete:
  - Customer user authentication APIs (`/api/users/signup`, `/api/users/login`, `/api/users/me`)
  - Authenticated user order history API (`/api/users/orders`)
  - User model and order linkage (`CustomerUser`, `Order.userId`)
  - Frontend user pages: `/signup`, `/login`, `/account`
  - Checkout auto-links orders to logged-in users and pre-fills user details
- Step 8 complete:
  - Database provider switched from PostgreSQL to MongoDB in Prisma schema
  - Docker stack switched from `postgres` to `mongo`
  - Readiness check updated to MongoDB ping command
  - DB sync flow standardized on `prisma db push`
  - Mongo backup/restore scripts via `mongodump` and `mongorestore`
- Step 9 complete:
  - Inventory reservation lock at checkout with auto-expiry + release on payment failure
  - Delivery slot + serviceable pincode support (public lookup + admin management APIs)
  - Wishlist and Save-for-Later user flows (API + storefront pages)
  - User returns portal + admin return management APIs
  - Loyalty points and referral code system with automatic rewards
  - Admin analytics and operations endpoints (business analytics, alerts, marketing automation runner)
  - Security hardening: admin account lockout, optional admin email OTP 2FA, JWT secret rotation fallback
  - Observability: request metrics endpoint and operational alert persistence
  - CI verification workflow (`lint`, `typecheck`, `build`) via GitHub Actions
