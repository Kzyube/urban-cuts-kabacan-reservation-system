[![Urban Cuts Kabacan — open the 28-second barbershop reservation trailer](docs/media/poster.webp)](docs/trailer.md)

<p align="center">
  <a href="docs/trailer.md"><strong>▶ Watch the silent preview</strong></a>
  &nbsp; · &nbsp;
  <a href="https://github.com/Kzyube/urban-cuts-kabacan-reservation-system/raw/refs/heads/main/docs/media/trailer.mp4">Download with sound (MP4)</a>
</p>

**Urban Cuts Kabacan** is an open source barbershop reservation system for bookings, GCash review, barber schedules, chairs, walk-ins, and customer follow-up.

## What’s new

- Waitlist offers advance automatically. The offered barber and chair stay held until the customer’s 30-minute window ends.
- Customers can opt in to opening alerts, closure updates with another available time, booking-change emails, and visit reminders.
- Calendar capacity now shows each barber and the shop total. Queue estimates use recent completed service times when available.
- Owners can filter reminder records and retry one due reminder. Closeout CSV exports can be filtered by date, barber, and service.
- Fresh database checks cover reservation races, waitlist slot protection, closure notices, and access permissions.

Email is off in the local demo. Production email and automatic waitlist updates use the protected maintenance endpoint described in the [setup notes](docs/setup-and-launch.md).

## Run the demo

Install Node.js 24. In the extracted project folder, open PowerShell on Windows, or Terminal on macOS/Linux, then run:

```text
npm ci
npm run dev
```

Open <http://127.0.0.1:3000>. The demo database and accounts start automatically. Press **Ctrl+C** to stop.

## Demo accounts

| Role       | Email                   | Password        |
| ---------- | ----------------------- | --------------- |
| Customer   | `customer@example.test` | `DemoCuts!2026` |
| Owner      | `owner@example.test`    | `DemoCuts!2026` |
| Shift lead | `marco@example.test`    | `DemoCuts!2026` |
| Barber     | `luis@example.test`     | `DemoCuts!2026` |

Customer sign-in: <http://127.0.0.1:3000/account> · Staff sign-in: <http://127.0.0.1:3000/staff/login>

## Try the update

1. As a customer, open **My waitlist** or make a booking.
2. As staff, view barber capacity and queue estimates in **Calendar**.
3. As owner, open **Settings → Daily report** to filter a date, barber, or service and export the CSV. Reminder delivery controls appear there too.

GCash is simulated: no money moves. Use fictional references such as `SIM812345`.

## Host and database choices

- The app runs as a Node.js server or Docker container. Netlify is one option; it is not required.
- Booking data uses PostgreSQL. You can use managed PostgreSQL or host your own. MySQL and SQLite are not supported yet because booking safety depends on PostgreSQL transactions and constraints.
- Customer sign-in and private GCash QR storage currently use Supabase services. You can use managed Supabase or self-host Supabase; a plain PostgreSQL database does not provide those services.
- Automatic waitlist and email work uses `/api/maintenance-job`. Netlify has a scheduled adapter; other hosts can call the protected endpoint from their scheduler.

The [deployment guide](docs/setup-and-launch.md) has Node, Docker, PostgreSQL, and scheduler setup notes.

## Screenshots

![Homepage](screenshots/home-1440.png)

![Staff calendar](screenshots/calendar-1440.png)

![Owner daily report with CSV filters](screenshots/owner-report-1440.png)

![Deposit review](screenshots/requests-1440.png)

![Mobile booking](screenshots/booking-390.png)

More screenshots: [About](screenshots/about-1440.png) · [Journal](screenshots/journal-1440.png) · [Haircut guide](screenshots/style-guide-1440.png)

## Roadmap

**Today, Urban Cuts runs in a browser.** Our next step is an installable web app (PWA) so customers and staff can open it from a home screen.

![Concept art for a desktop calendar, Android haircut picker and iOS booking confirmation](docs/media/roadmap.webp)

| Planned app | What we want to make easier |
| --- | --- |
| **Desktop** · Windows, macOS, Linux | Keep the day's appointments, walk-ins and chair assignments open at the front desk. |
| **Android** | Pick a favorite barber and respond to a waitlist opening on the go. |
| **iOS** | Rebook a previous cut and add the confirmed time to the phone's calendar. |

These are concepts with no release dates yet. We also want to verify Docker builds, support more sign-in, storage and email providers, and improve accessibility, translations and setup for multiple shops.

[Tell us which device you use at your shop](https://github.com/Kzyube/urban-cuts-kabacan-reservation-system/issues/new)

## Contribute

See [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, checks, and database change guidelines. Please don’t include real customer data, live GCash details, or secrets in issues or pull requests.

## Notes

- The local demo sends no emails and uses simulated GCash.
- The project code is MIT licensed. Stock photos keep the terms in [Image credits](docs/image-credits.md).
- [Setup and verification notes](docs/setup-and-launch.md)
