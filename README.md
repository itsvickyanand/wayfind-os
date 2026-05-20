# WayFind OS

Internal operations platform for **WayFind Trips Private Limited** (and rebrandable to RedLetter Holidays via `/admin/brand`). Covers CRM, AI-generated itineraries, the cinematic client portal, real PDF generation in WayFind's signature format, supplier bookings + PO + vendor payouts, and editable T&Cs / testimonials.

Stack: **Next.js 16** (App Router, Turbopack) · **React 19** + **TypeScript** · **Tailwind v4** · **Prisma 6** + **PostgreSQL (Neon)** · **NextAuth v5** · **Anthropic SDK** · **@react-pdf/renderer** · **qrcode**.

---

## Quick start (local)

```bash
# 1. Install deps (prisma generate runs automatically)
npm install

# 2. Copy env template, fill DATABASE_URL + AUTH_SECRET
cp .env.example .env

# 3. Start local Postgres + push schema + seed everything
npm run setup:local

# 4. Run the dev server
npm run dev
# → http://localhost:3000
```

Seed logins (all `password123`):
`admin@ / ops@ / sales@ / salesmgr@ / opsexec@ / finance@redletter.test`

---

## Deploying to Vercel (with Neon Postgres)

### 1. Push to GitHub
```bash
git init
git add -A
git commit -m "Initial commit"
gh repo create wayfind-os --private --source=. --push
```

### 2. Import on Vercel
1. Go to https://vercel.com/new
2. Import the `wayfind-os` repo
3. Don't deploy yet — open the project's **Storage** tab first

### 3. Provision Neon Postgres
1. In the project's **Storage** tab, click **Connect Database**
2. Pick **Neon** from the marketplace, follow the prompts
3. Neon will inject `DATABASE_URL` into your project env automatically
4. Pick the **bom1** (Mumbai) region for both Vercel and Neon to keep latency low

### 4. Set the remaining env vars (Project Settings → Environment Variables)

| Variable           | Value                                                                |
| ------------------ | -------------------------------------------------------------------- |
| `AUTH_SECRET`      | `openssl rand -base64 32`                                            |
| `AUTH_TRUST_HOST`  | `true`                                                               |
| `PUBLIC_URL`       | `https://<your-vercel-domain>.vercel.app`                            |
| `DATABASE_URL`     | (auto-injected by Neon)                                              |

`ANTHROPIC_API_KEY` is set inside the app via **Administration → Settings** after deploy — it's stored in `SystemSetting` and overrides the env var.

### 5. First deploy
Click **Deploy**. The build runs `prisma generate && next build`.

### 6. Initialize the production database
The first deploy will fail server actions because the Postgres tables don't exist yet. Either:

- **From your laptop (recommended)** — once you have the Neon connection string:
  ```bash
  DATABASE_URL="<neon-url>" npm run db:push
  DATABASE_URL="<neon-url>" npm run seed:all
  ```
- Or run those commands from a Vercel **Build Logs → Shell** session if your plan allows it.

### 7. Lock in PUBLIC_URL inside the app
After the first successful login on the live site:
1. Visit `https://<your-vercel-domain>.vercel.app/admin/settings`
2. Set **Public URL** to the same domain (the DB value overrides the env var, used for portal invites + magic links)

---

## What's in the box

### CRM
- Leads pipeline (`/crm/leads`) — stages, activities, change requests
- Clients (`/crm/clients`) — loyalty tier, history, family grouping
- Per-traveller profiles with passport + DOB

### Itineraries
- AI generation (`/itineraries/new`) — rule-hardened prompt, validator with auto-retry, sub-services manifest, named restaurant + flight suggestions
- Stay-based cinematic portal (`/portal/<token>` or one-click magic link `/api/portal/open?token=X&k=Y`)
- Real PDF in WayFind layout (`/api/pdf/itinerary/[id]`) — cover, welcome letter, hotels + Transportation/Activities manifest table, day-wise narrative with highlights + note callouts, inclusions/exclusions, full T&Cs, testimonials closing page

### Finance / Ops
- Quotations with line items + GST (`/quotations`)
- Manual invoices, proforma, credit notes (`/invoices`)
- Supplier bookings + auto-numbered POs (`/bookings/[id]`)
- Vendor payouts roll-up (`/vendors/payouts`)

### Brand identity (`/admin/brand`)
- Switch between WayFind / RedLetter presets, or override any individual field
- Offices, awards, season label, colour palette, default Wayfinder

### Editable Policies (`/admin/terms`)
- 8 T&C sections seeded verbatim from the WayFind PDF
- "Restore defaults" button regenerates from canonical text

### Testimonials (`/admin/testimonials`)
- Closing-page reviews on every itinerary PDF

---

## Non-obvious gotchas

1. **Prisma pinned to v6.** v7 dropped schema-level `url` in `datasource` — incompatible.
2. **Restart the dev/prod server after ANY schema change.** Long-running Next servers cache a stale `@prisma/client`.
3. **Two `PUBLIC_URL` sources, DB wins.** `SystemSetting.public_url` overrides the env var. If invite links point to the wrong host, fix both.
4. **Catalog locked to Bali + Andaman.** AI prompt enforces this. Don't re-seed soft-archived destinations.
5. **Master imagery is curated free stock.** Verified Unsplash + Picsum IDs in `prisma/seed-imagery.ts`.
6. **AI prompt is rule-hardened** (`src/lib/ai.ts`). Master-fed catalog only, multi-night stays, subArea matching, clock-time-leading slots, real check-in/check-out, no time contradictions. Pre-emit self-check is part of the prompt.
7. **WhatsApp via Twilio or WATI.** Configure provider + creds in `/admin/settings`. Falls back to manual share link.
8. **Stay-based portal rendering.** Days are grouped into stays for display; the underlying schema is day-by-day.

---

## Useful endpoints

| Path                                    | Purpose                                    |
| --------------------------------------- | ------------------------------------------ |
| `/api/pdf/itinerary/[id]`               | Full WayFind-style itinerary PDF           |
| `/api/pdf/quotation/[id]`               | Quotation PDF                              |
| `/api/pdf/invoice/[id]`                 | Invoice PDF                                |
| `/api/pdf/po/[supplierBookingId]`       | Purchase Order PDF                         |
| `/api/pdf/brief/[bookingId]`            | Pre-departure brief PDF                    |
| `/api/portal/open?token=X&k=Y`          | One-click magic link entry to client portal |

---

© WayFind Trips Private Limited / RedLetter Holidays — brand configurable via `/admin/brand`.
