# Metricmart Sellers Club

The creator studio and seller dashboard for **Metricmart**, built with Next.js App Router, React 19, Tailwind CSS v4, and Supabase.

## Features

- **Email OTP Authentication:** Passwordless sign-in via Supabase Auth (`signInWithOtp` / `verifyOtp`), PKCE/OTP callback handling (`/auth/callback`), session refresh in `proxy.ts`, and CSRF-protected `POST /logout`.
- **Dashboard Overview (`/dashboard`):** Displays 30-day earnings, total sales, product views, available wallet balance, recent products, and recent withdrawal requests.
- **Catalog & Product Management (`/dashboard/products`):**
  - Searchable, filterable, sortable, and paginated product table with live/hidden status toggling and delete confirmation.
  - Create (`/dashboard/products/new`) and edit (`/dashboard/products/edit/[id]`) workflows with drag-to-reorder preview images (`product-images` bucket) and custom product properties.
  - **ZIP-Only Asset Delivery:** Enforces `.zip` archives strictly under `50 MB` with client- and server-side validation, stored privately in Supabase Storage (`product-assets`) and linked to `public.products.asset_url`.
- **Analytics (`/dashboard/analytics`):** Interactive line, bar, and area charts (`recharts`) tracking daily earnings and sales volume across 7D, 30D, and 90D windows via `get_seller_daily_trend`.
- **Finances & Withdrawals (`/dashboard/payments`):** Manage UPI VPA payout details, request balance withdrawals, and track withdrawal request statuses and receipts.
- **Account Settings (`/dashboard/settings`):** Update seller profile information, review platform fees, sign out, or deactivate listings via `/api/seller/close-account`.

## Tech Stack

- **Framework:** Next.js 16 (`App Router`, `Turbopack`) + React 19 + TypeScript
- **Styling & Typography:** Tailwind CSS v4 with Fontshare **Cabinet Grotesk** and **General Sans**, paired with `@hugeicons/react`
- **Backend & Storage:** Supabase Auth, PostgreSQL (RLS), and Supabase Storage (`product-images`, `product-assets`)
- **Charts:** Recharts (lazy-loaded client bundle)

## Project Structure

```text
app/
├── api/seller/close-account/  # Authenticated listing deactivation & sign-out
├── auth/callback/             # PKCE & email OTP callback handler
├── dashboard/
│   ├── analytics/             # Seller analytics metrics & daily trend chart
│   ├── payments/              # Wallet balance, UPI setup & withdrawal receipts
│   ├── products/              # Paginated catalog table, create & edit pages
│   └── settings/              # Profile details, fees & account closure
├── login/                     # Email OTP authentication flow
├── logout/                    # POST sign-out endpoint
├── privacy/ & terms/          # Seller policy pages
components/                    # Forms, modals, sidebar navigation & table UI
modules/                       # Analytics & OTP authentication modules
utils/                         # Supabase SSR/browser clients, upload & server cache helpers
proxy.ts                       # Next.js session refresh & /dashboard auth guard
```

## Getting Started

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables** in `.env.local`:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_publishable_key
   SUPABASE_SECRET_KEY=your_supabase_secret_key
   ```

3. **Run the development server**

   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` — Start the Next.js development server
- `npm run build` — Create an optimized production build
- `npm run start` — Start the production server
- `npm run lint` — Run ESLint across the codebase
