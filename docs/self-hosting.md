# Set up a private LibreBarber shop

**Just exploring?** [Run the demo](../README.md#run-the-demo) on Windows, macOS or Linux. No Docker, hosting account or real payment details required.

For a new shop, use a separate copy of this repository. You need Node.js 24, Docker with Compose v2 and a dedicated Supabase project for sign-in and private files. Compose runs the app and PostgreSQL on your computer. Use a Supabase URL reachable from both the app container and your computer. A container’s `127.0.0.1` points to itself.

### 1. Generate settings

Open the project folder in PowerShell or Terminal.

```sh
npm ci
npm run setup
```

Keep both files private. The app gets `.env.host`. Only the database needs the administrator password in `.env.install`. The generator refuses to overwrite either file. Keep an encrypted copy of both.

Open `.env.host` in a text editor. Fill in `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` from your dedicated project. Keep the service key on the server. Leave reservations, GCash and email reminders disabled.

### 2. Check configuration and start

```sh
npm run doctor
npm run providers -- --init-storage --probe
docker compose up -d --wait db
npm run migrate -- --plan
npm run migrate
docker compose up --build -d --wait
```

The provider check can create the private `merchant-private` bucket, upload a tiny test image, verify anonymous access is denied and remove the test image. Omit both flags for read-only checks. Stop if a check fails.

Open [the shop](http://127.0.0.1:3000). Both app and database ports are bound to this computer. The shop starts closed. Use `docker compose stop` to pause and `docker compose up -d --wait` to resume. Keep the named database volume. **Deleting the volume erases the shop.**

### 3. Create your owner account

Set the Supabase Auth site URL to the exact app origin and allow redirects to `/account` and `/staff/login`. Follow the [mail template instructions](setup-and-launch.md#auth-storage-and-database-setup). Register a customer account with your own email, then verify it. You can also use an already verified account in that project.

```sh
npm run owner:setup
npm run doctor -- --database
```

Check the email carefully before typing `YES`. Only the first owner can be created this way. [Sign in as staff](http://127.0.0.1:3000/staff/login) and open **Settings → Set up your shop**. Configure services, hours and staff before testing with fictional appointments in the demo.

### 4. Keep the installation working

| Check | What to expect |
| --- | --- |
| `docker compose ps` | Both services healthy. Check `docker compose logs --tail 30 app` privately if startup fails. |
| `/health/live` | HTTP 204 while the server responds. |
| `/health/ready` | HTTP 204 when the app can read shop settings, 503 when unavailable. This does not sign in or send a payment. |
| `npm run maintenance` | Run every 15 minutes with Task Scheduler or cron from the project folder. Skip a second scheduler on Netlify. |
| `npm run backup` | Creates a [private recovery snapshot](#backup-and-recovery). Test restoration before accepting real bookings. |

Keep the server private until you configure HTTPS, a reverse proxy and the [launch checks](setup-and-launch.md). Change `APP_ORIGIN` and Auth redirects together. Run `npm run doctor -- --public --database`. Only set `TRUST_PROXY_IP=true` when the proxy replaces `X-Real-IP` with the actual client IP and clients cannot bypass the proxy. Otherwise rate limits can be shared. After changing settings, recreate the app with `docker compose up -d --wait app`.

### Backup and recovery

1. Before upgrading, run `npm run backup` **from the old checkout**. Keep its commit ID, the printed backup ID and an encrypted off-machine copy of the whole `.local/backups/<ID>` directory. Files contain personal data. Limit access, define retention and schedule regular backups.
2. Back up Supabase Auth separately and preserve user IDs. The snapshot covers the app’s PostgreSQL tables, shop images and referenced merchant PNGs. It omits sessions, one-time recovery links, throttling counters, unreferenced objects, provider accounts and server secrets.
3. To rehearse a restore, use the same code version, a separate **empty** database and an isolated Supabase destination. Use only a trusted snapshot. Copy the backup into the same relative path. Create a private `.env.restore` with `RESTORE_DATABASE_URL` (destination administrator URL), `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` for the destination. Keep delivery, bookings and GCash disabled.
4. Replace the example ID, database name and URL in these commands. Create a private `merchant-private` destination bucket first if you have QR files.

```sh
npm run restore -- BACKUP_ID --into restored_shop
npm run restore:files -- BACKUP_ID --to https://example.supabase.co
```

The first command checks the connected database name and rejects an existing app schema. The second verifies the destination URL and reads back each uploaded file. Matching files are safe to retry. A failed file transfer may leave already verified objects in place. Skip this step if `images` in the manifest is empty.

5. Configure the restored `urban_runtime` login using the [role instructions](setup-and-launch.md#auth-storage-and-database-setup), restore the matching Auth identities and point a separate test app at the restored services. Verify owner sign-in, staff restrictions, a known receipt, calendar, balances and private files before any switch. Check for pending notifications and reconcile payments since the snapshot. Keep the original installation intact.

**Upgrades** · After backing up, switch to the new checkout, run `npm ci`, inspect `npm run migrate -- --plan`, then run `npm run migrate` and rebuild. This runner tracks checksums and rejects edited history. Older installs managed by the Supabase CLI, manual SQL or the standalone demo must keep their existing migration and backup workflow. Never apply the same migrations through two tools.

### Use your own PostgreSQL server

Start a fresh checkout with `npm ci` and `npm run setup -- --external`. Supply a direct administrator `MIGRATION_DATABASE_URL` in `.env.install`. Run `npm run migrate` and [enable the restricted application login](setup-and-launch.md#auth-storage-and-database-setup). In `.env.host` set `DATABASE_URL` to that login with TLS, fill the provider settings and run the checks above. Skip Compose. Supply only app settings to your Node host or Netlify. For local Node testing run `npm run build` followed by `node --env-file=.env.host node_modules/next/dist/bin/next start --hostname 127.0.0.1`.

[Deployment details](setup-and-launch.md) · [Shop settings](shop-setup.md) · [Troubleshooting](../SUPPORT.md)
