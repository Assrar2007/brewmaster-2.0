# BrewMaster 2.0

### A calmer command center for independent coffee shops.

BrewMaster brings the daily rhythm of a coffee shop into one workspace: sales, orders, the kitchen queue, menu, stock, customers, staff, and shop insights. The project pairs a polished, responsive React interface with Supabase, Gemini, and Razorpay server-side integration scaffolding.

**Try the app:** [brewmaster-brown.vercel.app](https://brewmaster-brown.vercel.app/) · **Source:** this private GitHub repository

> **Current status:** BrewMaster is an active prototype, not a production-ready point-of-sale system. The local demo and authenticated dashboard are available, but most operations screens still use browser-local demo data. Live POS, orders, menu, inventory, customer, staff, and payment workflows are not fully connected to shared shop records. Do not enter real customer, payment, or business records.

---

## What you can explore

- **Shop overview** — a dashboard for recent sales, open tickets, popular products, customers, and stock alerts.
- **Point of sale** — a coffee shop order-taking experience with menu items and checkout flow in the demo.
- **Orders and kitchen display** — view tickets and move through service stages in the demo workspace.
- **Menu and inventory** — explore products, ingredients, quantities, and restock indicators.
- **Customers and staff** — see the customer and team management screens.
- **Analytics and settings** — browse shop-level insights and configuration areas.
- **Business copilot** — ask questions about shop metrics. The local demo uses rule-based answers; the Gemini server endpoint is scaffolded for authorized shop data.
- **Responsive interface and motion** — a coffee-inspired design system with animated interactions and layouts for different screen sizes.

### Integration map

| Area | In the repository | Current boundary |
| --- | --- | --- |
| Authentication | Supabase email/password sign-in and first-shop signup | Requires Supabase environment values and the included SQL migration |
| Shop data | Supabase schema, row-level security, and order workflow functions | Operational screens have not yet been migrated from local demo data |
| AI | Authenticated `/api/copilot` Gemini endpoint | Not yet connected to the dashboard copilot panel |
| Payments | Razorpay order, verification, and webhook endpoints | Demo POS is not connected to live checkout; use test credentials during integration |
| Hosting | Vercel configuration and SPA fallback | Deploy the `next/` directory as the Vercel project root |

---

## Run the local demo

The React + TypeScript application is in [`next/`](next/). The original static prototype files remain at the repository root for reference.

Requirements: Node.js compatible with the Vite version in `next/package.json` (Node 20.19+ or 22.12+ recommended) and npm.

```powershell
cd next
npm ci
npm run dev
```

Open the local address printed by Vite and choose **Continue with local demo**. The demo workspace stores its operational records in the current browser; it does not create shared shop data.

For local Supabase Auth or Vercel Functions, configure the environment variables below. Vite alone serves the frontend; use the Vercel development runtime (`vercel dev`) to exercise the `/api/*` functions locally.

## Configure integrations

1. Create a Supabase project and run [`next/supabase/migrations/202610150001_brewmaster_core.sql`](next/supabase/migrations/202610150001_brewmaster_core.sql) in its SQL editor.
2. Copy `next/.env.example` to `next/.env.local` and add your own values. Keep `.env.local` private; it is ignored by Git.
3. Set the Vercel project root directory to `next/`, then add the server variables in Vercel Project Settings → Environment Variables.
4. Configure Supabase Auth's Site URL and redirect URLs for your local app and production domain.
5. Start with Razorpay test-mode keys. Configure the webhook endpoint at `https://<your-domain>/api/payments/webhook` for `payment.captured`.

| Variable | Where it is used | Secret? |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Browser Supabase client | No |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser Supabase client (use with RLS) | No |
| `SUPABASE_URL` | Server Supabase client | No |
| `SUPABASE_PUBLISHABLE_KEY` | Server Supabase client | No |
| `SUPABASE_SECRET_KEY` | Privileged server-side Supabase operations | **Yes — server only** |
| `GEMINI_API_KEY` | Gemini copilot endpoint | **Yes — server only** |
| `GEMINI_MODEL` | Gemini model name | No |
| `RAZORPAY_KEY_ID` | Razorpay integration; the authenticated create-order endpoint returns it to checkout | Identifier, but configure through Vercel for this scaffold |
| `RAZORPAY_KEY_SECRET` | Razorpay payment verification | **Yes — server only** |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay webhook signature verification | **Yes — server only** |

Never put a Supabase secret key, Gemini key, Razorpay secret, or webhook secret in a variable beginning with `VITE_`, in source control, or in a screenshot/chat. Use separate development and production credentials.

## Build

```powershell
cd next
npm ci
npm run build
npm run preview
```

The Vite development server serves the frontend; the production build is in `next/dist/`. Vercel serves the SPA and the functions under `next/api/` when `next/` is configured as the project root.

## Project map

```text
outputs/
├── README.md                     # Project overview and setup guide
├── index.html, app.js, *.css     # Original static prototype/reference
└── next/
    ├── src/
    │   ├── app/                  # Landing, login, and route composition
    │   ├── components/           # Shared app shell and navigation
    │   ├── features/             # Dashboard and operations screens
    │   ├── lib/                  # Supabase client setup
    │   ├── state/                # Authentication and local demo state
    │   └── styles/               # Design tokens and global styles
    ├── api/                      # Gemini and Razorpay Vercel Functions
    ├── server/                   # Server-side Supabase helpers
    ├── supabase/migrations/      # Initial schema, policies, and DB functions
    ├── .env.example              # Environment variable names (blank values)
    ├── package.json
    └── vercel.json               # SPA routing configuration
```

## A practical next milestone

Connect an authenticated shop context and shared data repository, then migrate POS, orders, menu, and inventory workflows onto the included Supabase schema and database functions. After the UI reads and writes the same shop records, wire live checkout in Razorpay test mode, exercise signature and webhook handling, and only then plan production launch work.

## License

No license has been added yet. All rights remain with the project owner unless a license is added.
