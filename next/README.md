# BrewMaster 2.0

This folder contains the React + TypeScript app. The original static version remains at `../index.html` as a rollback/reference copy. Demo operations data remain browser-local. Supabase authentication and server endpoints are now scaffolded, but existing operational screens have not yet been moved to shared database records.

## Local demo

1. Open a terminal in `outputs/next/`.
2. Run `npm run dev` and open the local URL printed by Vite.
3. Continue with the local demo sign-in. No provider credentials are needed for demo mode.

## Supabase and Vercel setup

1. Create a Supabase project and apply `supabase/migrations/202610150001_brewmaster_core.sql` in its SQL editor.
2. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key. The app has email/password sign-in and first-shop signup when these browser settings exist; the auth trigger creates an owner membership and store.
3. Add the server settings from `.env.example` to `.env.local` for local Vercel Functions and to the Vercel project's environment variables before deployment. Keep `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY`, and Razorpay secrets out of all `VITE_` variables.
4. Configure the Razorpay webhook URL as `https://<your-domain>/api/payments/webhook` and subscribe to `payment.captured`. Use test-mode credentials first.
5. Deploy this folder as the Vercel project root. The `api/` directory contains Vercel Functions; `vercel.json` supplies the SPA route fallback.

## Integration status

- Supabase Auth signup/sign-in and the initial shop schema/RLS migration are present.
- `create_pos_order`, `advance_order_status`, and `complete_order` database functions calculate totals from database prices, validate ticket transitions, and apply recipe stock use transactionally. They are not yet wired to the demo POS screens.
- `/api/copilot` reads the authenticated shop's recent sales, stock, and menu data before calling Gemini. It is not yet wired to the local demo copilot panel.
- Razorpay create-order, signature/status verification, and `payment.captured` webhook endpoints are present. The current POS still creates local demo orders; live checkout must be connected after the screen data is migrated.
- No Supabase project, Gemini key, Razorpay account, Vercel deployment, or live-mode payment configuration has been supplied or verified.

The app is not yet a market-ready production release. Next implement the authenticated store selector/data repository and migrate POS, orders, menu, and inventory workflows to these database functions before enabling live payments.
