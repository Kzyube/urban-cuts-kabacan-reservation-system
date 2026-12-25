# Make Urban Cuts your own

Open **Staff → Settings** as an owner. In the [local demo](../README.md#run-the-demo), sign in at [Staff login](http://127.0.0.1:3000/staff/login) with `owner@example.test` and `LibreBarber!2026`.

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

The demo applies migrations automatically at startup. On managed or self-hosted PostgreSQL, back up the database and apply the four new [migrations](../supabase/migrations) in order from `20261225000100_business_profile.sql` through `20261225000400_shop_contacts.sql` before starting the updated server. Test the owner and guest workflows with fictional records first.
