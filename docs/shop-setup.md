# Make LibreBarber your own

Open **Staff → Settings** as an owner. In the [local demo](../README.md#run-the-demo), sign in at [Staff login](http://127.0.0.1:3000/staff/login) with `owner@example.test` and `LibreBarber!2026` on a fresh installation. Existing accounts keep their passwords.

## Guided setup

On a fresh hosted installation, [verify your first owner](https://libresuitex.github.io/LibreBarber-Docs/#online/9) before signing in. New owners start with a welcome screen. In the demo or an existing shop, select **Settings → Open guided setup**.

1. Check the connection and confirm your own display name.
2. Personalize the public page. Save each change you want to publish. Use a public contact link and your real address.
3. Choose your currency and time zone before taking any reservations. Enter opening hours, prices and staff shifts. If you work alone, use **I cut hair at this shop** to copy your weekly hours once.
4. Set payment methods and cancellation rules. GCash is optional. Keep real payment details out of the demo.
5. Preview the website and run a practice booking. No appointment, payment or message is kept. Repeat the test after changing settings or refreshing the page.
6. Review the checklist. Opening needs an owner confirmation and the [host launch settings](setup-and-launch.md#production-host-settings). Enabling hosting alone may open a shop previously enabled in Settings. Check both switches before making changes.

The step menu lets you return to any screen. Progress and public profile drafts stay in this browser. Explicitly save schedules, services, team changes and policies before leaving. Changes to an existing open shop take effect immediately.

## Quick edits

| Preview a palette in Settings                                              | See the finished storefront                                                                           |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| [![Owner choosing the Pine palette](media/wizard.webp)](media/wizard.webp) | [![Fictional North Studio homepage with Filipino booking labels](media/north.webp)](media/north.webp) |

## Set up your first shop

1. Open **Set up your shop** or **Edit business profile**. Enter your name, location, address and HTTPS contact page. Add a phone number or directions link if useful.
2. Pick your currency, time zone and customer labels. English and Filipino cover navigation and key booking steps. Staff tools and some explanatory text remain in English. Write your own service names and policies in your preferred language.
3. Choose **Original**, **Pine**, **Plum** or custom colors. Check the preview. Use a dark background and light accent for contrast.
4. Write your welcome message, service inclusions and story. Customize the receipt footer, reminder introduction and email signature. Try `Thanks for choosing {shop} for your {service}.` The demo sends no mail.
5. Enter up to six in-shop payment choices separated by commas, such as `Cash, Card`. These record customer preferences. Collect payment at the shop. Enter your cancellation policy, review and save.

Saving updates public pages. In **Logo and homepage photo**, publish a PNG, JPEG or WebP up to 2 MB and 16 megapixels. These images are public. Keep merchant QR images in **Merchant QR**.

## Before the first visit

- **Currency and time zone** — Set these before any booking or waitlist entry. Prices keep their numeric amounts. Check service prices before confirming. Changing currency pauses GCash, which requires PHP. Supported time zones have year-round offsets. Review scheduled staff access separately.
- **Local demo** — To try regional settings, use a fresh checkout, run `npm ci`, then `npm run dev -- --empty` on the first start. This creates fictional accounts without sample bookings. Existing databases are preserved. Run one local demo at a time.
- **Team & chairs → Services** — Assign skills and shifts. Check service visibility, eligibility, duration, cleanup, prices and deposits.
- **Settings** — Review opening hours, closures, change cutoff and booking rules. Existing appointments retain their original deadline. Follow the [hosting and payment checklist](setup-and-launch.md#production-host-settings) before live use.
- **Other locations** — Add up to eight HTTPS booking links for independently hosted branches. Each location maintains its own team, prices, accounts and database.

## Bring your records

In **Settings → Import and export**, choose an import type and use **Load sample** to see the JSON format. Replace the example with your own authorized data. Import up to 100 contacts or 30 services per batch. Matching phone numbers and service IDs are skipped.

- Owners can find imported names by phone when creating a walk-in. Importing a contact creates no login or access to earlier bookings.
- Prices and deposits use minor units. For example, 8000 means 80.00. New services start hidden. Assign a qualified barber, then enable the service.
- **Export shop data** downloads settings, hours, service definitions and customer contacts. Keep that JSON file private. Use the daily CSV for visits and a separate database backup for recovery.

## Upgrading an existing installation

The standalone demo applies migrations at startup. Keep the existing database and sign in with your current password. Updating the app does not reseed the shop.

For a hosted installation, back up PostgreSQL and apply only pending [migrations](../supabase/migrations) in filename order through [20261226000100_librebarber.sql](../supabase/migrations/20261226000100_librebarber.sql). Confirm the shop name, address, contact link and payment details in Settings before accepting new bookings. The sample address has no directions link.

New bookings use `LB-` references. Earlier references still work in owner recovery and retain their original calendar IDs. Keep the existing database schema, role and scheduled expiry job.

If you run the optional local Supabase stack, the CLI project ID is now `librebarber`. To keep using an existing stack, retain its previous project ID locally or migrate its data first. This does not affect the standalone demo.
