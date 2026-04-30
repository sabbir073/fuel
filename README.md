# NSFS — Web

Next.js 16 (App Router, React 19) frontend for the **Bangladesh National Smart Fuel System** (see `../Plan.md`).

**Now backed by a real Postgres database** via Supabase + Drizzle ORM, with bcrypt auth (NextAuth v5 + `@auth/supabase-adapter`), Row-Level Security on every table, server-action mutations, and a signed audit-event ledger.

## Features

- **Public surfaces** — landing page (with live notices from DB), transparency portal
- **Auth** — sign-in (real bcrypt), sign-up (3-step), OTP verify; Auth.js v5 + Supabase adapter; JWT sessions
- **System Admin dashboard** — overview, system health, integrations, pricing & fees (admin-tunable + audit history), financial, users (disable/enable), roles & permissions (full Role Builder with audit reason), audit log, data protection
- **Government dashboards** — national (live materialized-view KPIs), regional, district, upazila, ministry financial, **approvals queue (UAO/UFO with approve/reject mutations)**, **anomaly review (dismiss/warn/sanction)**, inspector console
- **Depot dashboards** — overview, stock, dispatches (ARC), tankers, reports
- **Pump dashboards** — owner, manager, **attendant tablet** (live recordSale mutation through traffic-light flow), cashier, **reconciliation (submitRecon writes recon + auto-sanctions)**, employees
- **Customer dashboards** — overview, my card (freeze/order via mutations), wallet (top-up via bKash/Nagad/Rocket form → real wallet_event + audit), my vehicles, purposes, sale history, complaints (file via real mutation)
- **RBAC** — typed role + permission catalogue (~80 actions × 28 roles). Permissions seeded from `lib/auth/rbac.ts` and editable from `/admin/roles`
- **Audit log** — every mutation writes a hash-chained, HMAC-signed `audit_events` row. Append-only enforced via Postgres triggers
- **Bilingual** — site-wide language toggle (EN ⇄ বাংলা) backed by `lib/i18n.tsx` Context + cookie + localStorage; covers homepage, header/footer, sidebar nav, dashboard tier labels

## Getting started

```bash
cd web
npm install
cp .env.example .env.local        # then fill in Supabase URLs/keys + AUTH_SECRET
npm run db:migrate                # applies schema + RLS + materialized views
npm run db:seed                   # seeds RBAC, 28 demo users, 8 customers, supply chain, sales
npm run dev
```

Open <http://localhost:3000>.

## Demo accounts

Every seeded user has the same password:

> **Password: `nsfs-2026`**

The login form accepts NID/phone/email (the email address shown below is the easiest):

| Role | Login email | Lands on |
|---|---|---|
| Super Admin (multi-roled) | `super.admin@nsfs.demo` | `/admin` (also `pump_owner` + `vehicle_owner`) |
| BPC Chairman | `bpc.chairman@nsfs.demo` | `/gov` |
| BPC Pricing Officer | `bpc.pricing.officer@nsfs.demo` | `/gov` |
| District Commissioner (Cumilla) | `dc@nsfs.demo` | `/gov` |
| Upazila Agriculture Officer (Cumilla Sadar) | `uao@nsfs.demo` | `/gov` (approvals queue) |
| Upazila Fisheries Officer (Khulna) | `ufo@nsfs.demo` | `/gov` |
| Inspector | `inspector@nsfs.demo` | `/gov/inspector` |
| Depot Manager | `depot.manager@nsfs.demo` | `/depot` |
| Pump Owner | `pump.owner@nsfs.demo` | `/pump` |
| Pump Attendant | `pump.attendant@nsfs.demo` | `/pump/attendant` (record sales) |
| Vehicle Owner | `vehicle.owner@nsfs.demo` | `/customer` |
| Citizen | `citizen@nsfs.demo` | `/customer` |
| (and 16 more — one per role) | `<role>.<...>@nsfs.demo` | tier per role |

### Sample customer accounts (Bangla names, fully populated)

| Email | Cards | Vehicles | Purposes |
|---|---|---|---|
| `karim@nsfs.demo` | NFC `12345678` | motorcycle + private_car | irrigation (approved) |
| `fatema@nsfs.demo` | digital `23456789` | motorcycle | — |
| `abdul@nsfs.demo` | NFC `34567890` | private_car | household_cooking (approved) |
| `nusrat@nsfs.demo` | digital `45678901` | motorcycle + cng_rickshaw | — |
| `ismail@nsfs.demo` | NFC `56789012` | truck + lcv | — |
| `rashida@nsfs.demo` | digital `67890123` (frozen) | motorcycle | — |
| `hasan@nsfs.demo` | NFC `78901234` | private_car + tractor | — |
| `sharmin@nsfs.demo` | digital `87654321` | bus | — |

Each customer has ~20 historical sales over the last 30 days — the customer dashboard will render real data immediately on first sign-in.

## Database scripts

| Command | Purpose |
|---|---|
| `npm run db:generate` | drizzle-kit — produce SQL migrations from schema files |
| `npm run db:migrate` | apply migrations + hand-authored `0001_rls_policies.sql` + `0002_views.sql` |
| `npm run db:seed` | populate RBAC + demo users + supply chain + customers + sales + notices (idempotent) |
| `npm run db:reset` | drop everything → re-migrate → re-seed |
| `npm run db:studio` | Drizzle Studio (web UI) |
| `npm run db:check` | drift / consistency check |

## Project layout

```
db/
├── client.ts                 Drizzle client (postgres-js, DATABASE_URL, prepare:false)
├── migrate.ts                applies migrations via DIRECT_URL
├── reset.ts                  drops all NSFS tables/enums (re-runnable)
├── seed.ts                   seed orchestrator
├── bootstrap-env.ts          loads .env.local before other imports
├── schema/                   per-domain Drizzle schemas (auth, identity, rbac, cards, vehicles,
│                             wallet, supply, transactions, audit, config)
├── migrations/               0000 generated · 0001 RLS · 0002 materialized views
└── seed/                     00 RBAC · 01 system_config · 02 users-per-role · 03 offices
                              · 04 supply chain · 05 customers · 06 cards/wallets · 07 sales
                              · 08 recon/anomalies · 10 notices

lib/db/
├── queries/
│   ├── customers.ts          listVehicles, getActiveCard, getWallet, listSalesForUser, etc.
│   └── dashboards.ts         national KPIs, by-district, by-fuel-type, anomalies, recon, RBAC
└── mutations/
    ├── audit.ts              writeAuditEvent — HMAC-signed hash-chained ledger
    └── index.ts              topUpWallet, freezeCard, orderCard, recordSale, submitRecon,
                              approvePurpose, actionAnomaly, fileComplaint, updateSystemConfig,
                              setRolePermissions, disableUser, enableUser

app/
├── (auth)/                   login (real bcrypt), register, verify-OTP
├── (dashboard)/              all 5 tiers, mostly server components calling lib/db/queries
│   ├── customer/             card-actions, topup-form, complaint-form (client mutation forms)
│   ├── gov/                  approval-queue, anomaly-actions (client mutation forms)
│   ├── admin/                pricing-form, role-manager, user-actions (client mutation forms)
│   ├── pump/                 attendant-ui (record sale), recon-form
│   └── depot/                read-only for now
├── api/auth/[...nextauth]/   Auth.js handlers
├── transparency/             public portal
└── page.tsx                  landing — fetches notices from DB, renders LandingClient
```

## Auth flow

1. User submits `/login` form → POSTs to NextAuth Credentials provider.
2. Provider calls `auth.ts:authorize`:
   - Normalize identifier (email vs phone)
   - `select id, password_hash, status from users where ...`
   - `bcrypt.compare(password, password_hash)`
   - Load active `user_roles` via JOIN
   - Choose `activeRole` from the dropdown if it's in the user's role set
3. JWT issued; cookie set; Server Components read `auth()` to get the session.
4. `proxy.ts` redirects unauth'd hits on `/admin /gov /depot /pump /customer` to `/login?from=…`.
5. Every server action calls `requireSession()` + `hasPermission(roles, "<perm>")` then `db.transaction(...)` then `writeAuditEvent(...)`.

## Row-Level Security

All public tables have RLS enabled. Policies grouped by class:

- **Owner-scoped** (`fuel_cards`, `wallets`, `wallet_events`, `vehicles`, `purposes`, `quota_states`, `complaints`, `card_orders`) — `user_id = auth.uid()` for SELECT/UPDATE.
- **Owner-via-card** (`sales`, `jerry_can_sale_evidence`, `subsidy_disbursements`) — joined via `fuel_cards.user_id = auth.uid()`.
- **Government / supply** — `using (false)` for the anon client. Officer dashboards go through server actions on the Drizzle client (which connects as the postgres role and bypasses RLS).
- **System / RBAC** — service-role only.
- **Public** — `notices` SELECT where `published_at <= now()`.

Drizzle's `db/client.ts` always bypasses RLS — every Server Component must authorize the caller before issuing SQL. Lint guards against importing `db/client.ts` outside `lib/db/queries/**` and `lib/db/mutations/**`.

## Mutation cheat sheet

All under `lib/db/mutations/index.ts`, all server actions, all wrapped in a transaction with `writeAuditEvent`:

```ts
await topUpWallet({ amount: 500, mfsProvider: "bkash", mfsTxnId: "..." });
await freezeCard(cardId);
await unfreezeCard(cardId);
await revokeCard(cardId, reason);
await orderCard({ kind: "nfc" });             // debits wallet by NFC card price
await recordSale({ cardId8, pumpId, fuelType, litres, takaCharged, entryMethod, clientUuid });
await submitRecon({ pumpId, dipstickOpenL, dipstickCloseL, totalizerOpen, totalizerClose });
await approvePurpose(purposeId, allowanceL, validFrom, validTo);
await rejectPurpose(purposeId, reason);
await actionAnomaly(anomalyId, "dismiss" | "warn" | "suspend", reason?);
await fileComplaint({ kind, body });
await resolveComplaint(complaintId, note);
await updateSystemConfig({ perRefuelFeeBdt: 0.15 }, "Quarterly review");
await setRolePermissions(roleId, permissionIds[], reason);
await disableUser(userId);
```

## Audit ledger

Every mutation writes one `audit_events` row containing:

- `actor_user_id`, `actor_role`, `action`, `resource`, `target_id`
- `before_json`, `after_json`, `before_hash`, `after_hash`
- `prev_hash` (chain) and `signature` = `HMAC-SHA256(AUTH_SECRET, prev_hash | actor | action | target | beforeHash | afterHash | createdAt)`

The ledger is append-only — Postgres triggers in `0001_rls_policies.sql` raise an exception on `UPDATE`/`DELETE`. Same for `wallet_events` and `tanker_gps_pings`.

## Building for production

```bash
npm run build
npm run start
```

42 routes prerendered; ~102 KB shared First Load JS.
