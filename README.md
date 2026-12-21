# Urban Cuts Kabacan Reservation System

A mobile-first barbershop reservation app for Urban Cuts Kabacan. Customers can book as guests or sign in, choose a haircut and barber, and request a time. Staff manage the shared calendar, walk-ins and manually reviewed GCash deposits.

![Desktop homepage](screenshots/home-1440.png)

## Quick start for friends

Install Node.js 24 and npm. On Linux x64, run these commands from the cloned repository.

```bash
npm ci
npm run db:local
npm run seed
npm run dev
```

Open http://127.0.0.1:3000 in your browser. The local database and fictional accounts are created during setup. On later runs, use `npm run db:local` and `npm run dev`. For macOS, Windows or full Supabase testing, follow the Supabase instructions below.

### Demo access

Open http://127.0.0.1:3000/staff/login and use one of these local accounts.

| Email                 | Role                            |
| --------------------- | ------------------------------- |
| owner@example.test    | Owner                           |
| marco@example.test    | Barber and temporary shift lead |
| luis@example.test     | Barber                          |
| customer@example.test | Customer                        |

The local demo password is `DemoCuts!2026` for each account. These accounts exist only in the local demo. Shift lead access lasts eight hours after seeding.

### What to try

1. Open **Book a haircut** in a guest browser window. Pick a service, barber and available time.
2. Choose **Request without a deposit** and save the private link. Sign in as owner in another browser profile and approve it under **Requests & deposits**.
3. Try a GCash hold using a fictional reference such as `SIM812345`. As owner, open the request, reveal the simulated ledger entry and verify the matching reference, amount and time. No money moves.
4. Open **Calendar** to add a walk-in and update attendance. Try signing in as Luis to see the barber view.
5. Review the mobile layout in [the phone screenshot](screenshots/home-390.png) and [the staff calendar](screenshots/calendar-1440.png).

### Project notes

- Built with Next.js, TypeScript, Tailwind CSS, PostgreSQL and Supabase. Netlify configuration is included for a future deployment.
- The local demo uses fictional staff and simulated payments. Live reservations and GCash require separate owner approval and configuration.
- Run `npm test` for unit tests, `npm run test:db` for database and concurrency tests, and `npm run build` followed by `npm run test:browser` for browser tests. Browser tests need Chromium or a configured `CHROME_PATH`.
- Feedback on booking flow, mobile usability and staff workflows is welcome. Please use fictional customer details when testing.
- This project has not been deployed. See the setup and launch notes below for remaining Supabase and Netlify verification.

## Application overview

A single-shop, mobile-first booking application built with Next.js App Router, strict TypeScript, React, Tailwind CSS, PostgreSQL, Supabase Auth and Storage. The deployment target is Netlify. Nothing in the setup publishes the app. Real reservations and GCash start disabled.

## Run this checkout

Use Node 24 LTS and npm 11. The standalone path works on Linux x64 as an ordinary user. It starts PostgreSQL 17 on loopback, runs the migrations in order, and writes random local secrets to the ignored `.env.local` file. It uses local password sessions and a simulated ledger. Use the Supabase path below for provider integration or other operating systems.

For a **fresh copy** run these commands from the project folder.

```bash
npm ci
npm run db:local
npm run seed
npm run dev
```

This workspace is already installed and seeded. After a restart run `npm run db:local` and `npm run dev`. Repeated startup preserves data and applies new migrations. Seed deliberately refuses to overwrite existing staff. Stop Next with Ctrl+C and the standalone database with `npm run db:stop`. Keep the database on loopback. The generated database lives in `.local/postgres` and uses port 55439. Keep `.env.local` together with this cluster. To start fresh, stop both processes, move both the directory and env file to a private backup and repeat setup.

Open [Home](http://127.0.0.1:3000/), [Book](http://127.0.0.1:3000/book), [My bookings](http://127.0.0.1:3000/bookings), [Account](http://127.0.0.1:3000/account) or [Staff sign-in](http://127.0.0.1:3000/staff/login). Use the same hostname throughout your session.

All fixture accounts use the development-only password `DemoCuts!2026`.

| Local email           | Access                                                     |
| --------------------- | ---------------------------------------------------------- |
| owner@example.test    | Owner, all staff screens                                   |
| marco@example.test    | Barber and temporary shift lead for eight hours after seed |
| luis@example.test     | Barber with a lunch break                                  |
| carlo@example.test    | Barber on leave on seed day                                |
| customer@example.test | Customer with an upcoming visit                            |

Use separate browser profiles for the counter and the guest. All names, visits, mobile numbers, sign-ins and transactions in the fixtures are fictional. The supplied concept image is served only on local demo and development databases. The project brief and design PDF stay outside public assets.

### Try a reservation

1. Pick a haircut and a qualifying barber, then choose a time. Times use Asia/Manila even when the device uses another zone. The listed duration includes the free wash.
2. Use a fictional name and mobile such as `09000000001`. A kids’ visit uses guardian details. For an unpaid request, save the private link and approve the request in **Requests & deposits**. The time remains open until approval.
3. For a deposit, save the private link and submit a new fictional alphanumeric reference such as `SIM812345`. The demo cannot accept money. A reference beginning with `MISS` simulates no ledger entry, and `WRONG` simulates a mismatched amount. Reusing a reference exercises duplicate handling.
4. As the owner or active lead, select the claim and choose **Show full reference**. Compare the simulated incoming transaction, enter its reference, amount and Manila time, check the verification box and confirm. Switch back to the guest tab. A verified ₱50 leaves ₱70 on a regular visit and ₱50 on either other cut.
5. For a late payment choose **I already paid** after expiry. Reconcile it in the queue. A proposed replacement requires customer consent, fresh capacity and explicit payment verification. Release unverified claims only with a reason. The owner records follow-up outcomes. No button sends, refunds, transfers or forfeits money.
6. Open **Calendar** to add a walk-in or phone or Facebook visit. Pick a date with a staffed shift. The earliest time can be off-grid. The barber can check in, start and complete assigned visits. The owner can update shifts, coverage and closures under **Team & chairs**, prices under **Services**, and policies, reports and the audit history under **Settings**.

The standalone password recovery form writes the latest single-use link to the private file `.local/inbox/recovery.txt` for 15 minutes. Open it locally and discard the file. No messages leave this machine. Demo staff invitations display a temporary local password once. In Supabase mode the owner receives a private invite URL to share through an approved channel. Invited staff need a role, skills and shifts or a timed lead assignment.

## Full local Supabase setup

Use a separate checkout or move the standalone env file aside first. Install Docker with its daemon running and the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started). The commands below use npm to run the CLI. The project already has a config and migrations.

```bash
npm ci
npx supabase@3.7.0 start
npx supabase@3.7.0 status
cp .env.example .env.local
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Paste the generated value into `SESSION_SECRET`. Use the local PostgreSQL connection URL, API URL, publishable or anon key and secret or service role key shown by the CLI. Keep `APP_MODE=development`, the loopback origin and both live flags false. Never commit the env file. Local start applies migrations. For an existing disposable local stack use `npx supabase@3.7.0 migration up --local`. Use `npx supabase@3.7.0 db reset --local` only to deliberately rebuild a disposable local database.

```bash
npm run seed
npm run dev
```

This path creates confirmed fictional users with the local Supabase Auth admin API. Check local Auth messages in the mail viewer reported by the CLI. The local email templates live in `supabase/templates`. Stop the stack with `npx supabase@3.7.0 stop`.

### Auth, Storage and database setup

- Configure the Auth site URL as the exact origin without a trailing slash. Allow redirects to `/account` and `/staff/login` on that origin. Use distinct projects and exact origins for local, preview and live environments.
- Enable password sign-in and confirmed email signup. Copy the confirmation and recovery [email templates](https://supabase.com/docs/guides/auth/auth-email-templates) from this project to the corresponding hosted templates. They deliver a token hash and type in the fragment. The app exchanges it using verifyOtp and removes the fragment. Configure and test a mail provider before offering hosted recovery. Do not enable signup via a staff form.
- Never use the demo seed on a hosted project. To bootstrap a fresh real project, create and verify the intended individual owner's customer Auth account. Use an operator-only env file pointing to that project and set `APP_MODE` to the target mode. Run `npm run owner -- "verified-owner@example.org" "Owner name"` with the verified real address and name. The script refuses an unverified address or a second bootstrap. Run before inviting other staff. Remove elevated bootstrap credentials afterwards.
- Run migrations with the project migration role. On Supabase they create `urban_runtime` with no login, scoped grants and explicit RLS policies. From a secure administrator psql session run `ALTER ROLE urban_runtime LOGIN` and then `\password urban_runtime` to set a generated password without including it in command history. Use this role for the runtime database URL. Grant no membership to public API roles. Use the [Supabase connection panel](https://supabase.com/docs/guides/database/connecting-to-postgres) for the correct host, database and pooler username. Use TLS and the transaction pooler for functions. The server disables prepared statements. Keep the private `uc` schema out of the PostgREST exposed schema list.
- The private `merchant-private` Storage bucket accepts PNG and JPEG up to 2 MiB. Leave customer and staff Storage policies closed. Only server routes use the service key. Owner upload requires reauthentication, recipient preview, explicit approval, content validation and PNG re-encoding. QR replacement pauses deposits and rejects active payment checkouts. A guest can retrieve a QR only during their own valid hold. No live QR belongs in a preview, screenshot or fixture.
- The Supabase migration schedules `uc.expire_visits()` every minute with pg_cron. Verify with `select jobname, schedule, active from cron.job where jobname='urban-expiry'`. If needed enable pg_cron in Supabase and run `select cron.schedule('urban-expiry','* * * * *','select uc.expire_visits()')` once. The standalone demo runs the same cleanup once a minute while Next is running. Relevant transactions also expire stale reservations under lock.

## Verification

Use the local development database administrator for tests. The test runner creates a uniquely named disposable database with fresh migrations and fixtures and removes it on exit. It refuses non-loopback hosts. Tests do not reset your demo. The browser suite uses a separate server on 127.0.0.1 port 3137 and the latest production build. Install Chromium once, or set `CHROME_PATH` to an existing Chromium-family executable. On this machine the tests detect Brave automatically.

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
npm run test:db
npm run build
npx playwright install chromium
npm run test:browser
npm audit --omit=dev
```

For edits use `npm run format`. Browser tests capture examples under [screenshots](./screenshots). The test server uses the local identity adapter. Test Supabase signup, staff invite redemption, mail redirects, real storage permissions and Netlify function connectivity in their target environments separately.

## How reservations stay consistent

- The server reads the database clock and stores visits as timezone-aware instants. Quote amounts are integer centavos. Each visit retains its original price, duration, cleanup, chair type, deposit and policy.
- The single shop uses a transaction-scoped PostgreSQL advisory lock for reservation and configuration changes, including cross-day moves. The same scheduler intersects hours and overrides with shifts, time off, skills, compatible chairs and occupied half-open ranges. Ties use fewest occupied minutes then name and ID. Independent GiST exclusions on barber and chair backstop the application checks.
- An unpaid request consumes no resources. Holds, reviews and confirmations do. Timely submissions stay protected after the checkout deadline. A review that reaches the visit time becomes a payment case. The oldest reviews appear first with overdue alerts for the lead and owner. A unique merchant and normalized reference plus one payment per visit prevent double credit.
- Each protected action checks the authenticated identity, current role and ownership server-side. A private link proves access to one booking. The token is exchanged from a URL fragment, stored as a digest in PostgreSQL and scoped via an HttpOnly cookie. Guest access expires 90 days after the original visit unless replaced by the owner following identity verification. Keep private links out of messages to third parties, logs and analytics.
- Use the owner’s **Recover a customer’s private link** control with the booking reference in **Requests & deposits**. Check the original contact before replacing the link. The prior link stops working immediately. A reference or phone number alone never grants customer access.

### Data handling

Before launch agree on an owner-approved retention period and procedure. Review completed visits and expired guest grants periodically. Resolve open payment cases before redaction. Using a restricted operator transaction, clear contact names, mobile numbers, internal notes, guest digests and customer associations on eligible old visits. Remove unused customer profiles after unlinking the visits and handle Auth deletion separately through the verified account removal process. Retain required payment evidence, anti-reuse references and audit records under the approved policy. Remove obsolete QR objects after checking that no live booking needs them. Restrict backups and apply the same retention schedule. Do not log request bodies, customer information, payment references or private URLs.

## Netlify handoff for later

No hosting project, deployment or Facebook change is part of local setup. When explicitly authorized, connect this repository using [Netlify’s Next.js integration](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/). Use the repository root, Node 24, `npm run build` and `.next` as specified by `netlify.toml`. Keep App Router server functions enabled.

| Server variable                 | Purpose                                                                                                                      |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| APP_MODE                        | demo for standalone only, development for local Supabase, preview for isolated review, production for the approved live site |
| APP_ORIGIN                      | Exact HTTPS origin in hosted environments, no trailing slash                                                                 |
| DATABASE_URL                    | Server-only TLS connection to the correct isolated Supabase database                                                         |
| SUPABASE_URL, SUPABASE_ANON_KEY | Project endpoint and Auth client key                                                                                         |
| SUPABASE_SERVICE_ROLE_KEY       | Server-only Auth administration and private Storage                                                                          |
| SESSION_SECRET                  | Separate random secret per environment, at least 32 characters                                                               |
| ALLOW_LIVE_RESERVATIONS         | false until the shop is ready and validated                                                                                  |
| ALLOW_LIVE_GCASH                | false until the separate GCash review is complete                                                                            |

Keep secrets in scoped Netlify environment settings, available to server functions. Never use a NEXT_PUBLIC prefix for these values. Give branch builds and deploy previews separate credentials and both live flags set to false. Verify that the Netlify runtime exposes its production context before enabling live features. Hosted environments refuse a database marked as demo. Live operation uses the typographic homepage until approved photography is available.

1. Apply the migrations to a clean, approved Supabase project, for example with `npx supabase@3.7.0 link --project-ref YOUR_PROJECT_REF` followed by a reviewed `npx supabase@3.7.0 db push`. Verify role grants, the private bucket and the expiry job. Configure Auth and bootstrap the owner.
2. Confirm staff names, shifts, kids’ skills, breaks, chairs, wash-inclusive timing, cleanup, prices, student eligibility, cutoff, cancellation and no-show handling. Verify the address, contact channel, branded assets and exact map pin. Until supplied, directions search for the address.
3. Test the hosted origin, authentication, authorization, cookies and redacted logs with both live switches off. Only after approval enable the reservations environment flag and validate the details in owner Settings before accepting bookings.
4. Separately confirm merchant permission for online QR use, the stable account identifier, the approved recipient, the kids’ deposit, review coverage, refund rules and published policy. Enable GCash only with both owner approval and the separate environment switch. Require manual matching of incoming records. Use a controlled launch check with the owner.
5. Once approved and deployed, add the HTTPS booking URL ending in `/book` to the shop’s Facebook action button or bio. Verify it in Facebook’s phone browser, including saving and reopening a private link. No customer alerts are assumed.
