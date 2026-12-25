# How LibreBarber handles a booking

LibreBarber runs as one Next.js application for one shop. The customer site and staff workspace share the same scheduling rules. PostgreSQL stores appointments and enforces exclusive use of each barber and chair.

[Run locally](../README.md#run-the-demo) · [Deployment](setup-and-launch.md) · [Database tests](../tests/database.test.ts)

## Where requests go

```mermaid
flowchart TD
  Guest["Customer browser"] --> API["Next.js action handler"]
  Staff["Staff browser"] --> API
  Timer["Host scheduler"] -->|Protected job| API
  API --> Session["Identity and session checks"]
  Session -->|Demo| Demo["Local accounts"]
  Session -->|Hosted| Supa["Supabase Auth and private QR storage"]
  API --> Booking["Reservations and staff operations"]
  API --> Admin["Calendar and shop settings"]
  API --> Jobs["Maintenance"]
  Jobs -->|Opted in| Email["Email provider"]
  Booking --> DB[("PostgreSQL")]
  Admin --> DB
  Jobs --> DB
  Demo --> DB
```

The [action handler](../app/api/%5Baction%5D/route.ts) checks the origin, request format and size, throttles requests and resolves identity. Each operation checks the permissions it needs. A guest link grants access to one booking. A barber sees assigned work. A lead can review requests during coverage. Shop administration belongs to the owner.

## Why two customers cannot take the last chair

```mermaid
sequenceDiagram
  participant A as Customer A
  participant B as Customer B
  participant API as Reservation handler
  participant DB as PostgreSQL
  A->>API: Hold the last compatible chair
  API->>DB: Begin transaction and acquire shop lock
  B->>API: Hold the same time
  API->>DB: Second transaction waits for lock
  DB-->>API: First transaction reads availability
  API->>DB: Save hold and commit
  API-->>A: Slot held
  DB-->>API: Second transaction reads updated schedule
  API-->>B: Conflict, choose another time
```

This example assumes no other compatible assignment is free. The [transaction helper](../lib/db.ts) takes a transaction-scoped advisory lock and expires stale reservations before loading the schedule. The [scheduler](../lib/schedule.ts) checks hours, skills, shifts, breaks, chair type, cleanup and existing allocations. Database exclusion constraints protect both resources. A repeated checkout request uses its original request key to avoid a duplicate booking.

## Which visits occupy time?

| State | Occupies time? | Next action |
| --- | --- | --- |
| Unpaid request | No | Staff check availability again on approval. |
| Checkout hold | Yes, until expiry | Customer submits a reference. |
| Deposit review | Yes | Staff match the reference against the merchant record. |
| Confirmed | Yes, including cleanup | Staff manage arrival and service. |
| Active waitlist offer | Yes, for the allocated window | Customer accepts or the offer expires. |

A submitted reference alone cannot confirm a deposit. Keep simulated transactions in the demo. See [operating rules](setup-and-launch.md#how-reservations-stay-consistent) for late reviews, private links and cancellation handling.

## Where to make changes

| Task | Start here |
| --- | --- |
| Calendar data and rendering | [Dashboard](../lib/admin.ts) → [staff workspace](../components/staff.tsx) → [visual calendar](../components/visual-calendar.tsx) |
| Availability and reservations | [Scheduler](../lib/schedule.ts) · [reservation actions](../lib/reservations.ts) · [migrations](../supabase/migrations) |
| Sessions, payments and receipts | [Identity](../lib/auth.ts) · [payments](../lib/payment.ts) · [receipt PDF](../lib/receipt-pdf.ts) |
| Background work | [Demo expiry timer](../lib/local-expiry.ts) · [maintenance job](../lib/maintenance.ts) · [Netlify adapter](../netlify/functions/maintenance.mjs) |

Use [unit tests](../tests/unit.test.ts) for scheduling rules, [database tests](../tests/database.test.ts) for races and role checks, and [browser tests](../tests/app.spec.ts) for what each user sees.
