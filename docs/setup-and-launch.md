# Supabase setup and launch notes

## Optional customer email

Customers can opt in during booking. Netlify scheduled functions check every 15 minutes
for confirmed visit reminders, waitlist offer expiry, opening alerts, and closure updates.
Changed visits can receive an update for the new time. The standalone demo stores email choices
without sending email.

For an approved hosted launch, configure a Resend sender and set
`REMINDER_FROM`, `RESEND_API_KEY`, `REMINDERS_ENABLED=true` and a random
`WAITLIST_JOB_SECRET` in the production environment. Keep the job secret server-only.
Leave email disabled in previews. Test delivery with a consenting test recipient before
enabling it for customers. See the [Netlify schedule guide](https://docs.netlify.com/build/functions/scheduled-functions/)
and [Resend email API](https://resend.com/docs/api-reference/emails/send-email).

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
npm run dev:app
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
| REMINDER_FROM, RESEND_API_KEY   | Approved sender and Resend API key for opt-in email                                                                          |
| REMINDERS_ENABLED               | true only after delivery has been tested and approved                                                                        |
| WAITLIST_JOB_SECRET             | Random server-only bearer secret shared by the scheduled worker and app                                                      |

Keep secrets in scoped Netlify environment settings, available to server functions. Never use a NEXT_PUBLIC prefix for these values. Give branch builds and deploy previews separate credentials and both live flags set to false. Verify that the Netlify runtime exposes its production context before enabling live features. Hosted environments refuse a database marked as demo. Live operation uses the typographic homepage until approved photography is available.

1. Apply the migrations to a clean, approved Supabase project, for example with `npx supabase@3.7.0 link --project-ref YOUR_PROJECT_REF` followed by a reviewed `npx supabase@3.7.0 db push`. Verify role grants, the private bucket and the expiry job. Configure Auth and bootstrap the owner.
2. Confirm staff names, shifts, kids’ skills, breaks, chairs, wash-inclusive timing, cleanup, prices, student eligibility, cutoff, cancellation and no-show handling. Verify the address, contact channel, branded assets and exact map pin. Until supplied, directions search for the address.
3. Test the hosted origin, authentication, authorization, cookies and redacted logs with both live switches off. Only after approval enable the reservations environment flag and validate the details in owner Settings before accepting bookings.
4. Separately confirm merchant permission for online QR use, the stable account identifier, the approved recipient, the kids’ deposit, review coverage, refund rules and published policy. Enable GCash only with both owner approval and the separate environment switch. Require manual matching of incoming records. Use a controlled launch check with the owner.
5. Once approved and deployed, add the HTTPS booking URL ending in `/book` to the shop’s Facebook action button or bio. Verify it in Facebook’s phone browser, including saving and reopening a private link. Customer emails require the opt-in and production settings above.
