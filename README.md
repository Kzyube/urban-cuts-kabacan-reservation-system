# Urban Cuts Kabacan

**A reservation system built around the real rhythm of a barbershop.** Urban Cuts brings bookings, deposits, barber schedules, chairs, walk ins and customer follow up into one workspace.

## Why it stands out

- Matches bookings to barber skills, shifts and workload. Cleanup time, breaks and leave stay unavailable.
- Connects online reservations and GCash review with the live shop floor, walk in queue and service timers.
- Offers opened appointment times to waitlisted customers in order, with a 30 minute booking window.
- Turns shop activity into a seven day capacity forecast, 30 day service time trends and a daily CSV closeout.
- Previews appointment conflicts before owners change shop hours, shifts or staff time off.

Customer rescheduling also suggests nearby available times. Owners can review reminder delivery and retry due email reminders when production email is configured.

Explore haircut guides, About and the grooming journal. Stock photos illustrate styles and are credited in [Image credits](docs/image-credits.md).

![Desktop homepage](screenshots/home-1440.png)

## Run it

Install [Node.js 24](https://nodejs.org/en/download). The demo supports Windows x64, macOS and Linux.

On GitHub, select **Code → Download ZIP**, extract it and open a terminal in the extracted folder. On Windows, use PowerShell. Run

```bash
npm ci
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). The app creates the demo database and accounts automatically. Press Ctrl+C to stop.

## Demo accounts

| Role       | Email                 |
| ---------- | --------------------- |
| Customer   | customer@example.test |
| Owner      | owner@example.test    |
| Shift lead | marco@example.test    |
| Barber     | luis@example.test     |

Password for all accounts is `DemoCuts!2026`.

Customer login is at [Account](http://127.0.0.1:3000/account). Staff login is at [Staff sign-in](http://127.0.0.1:3000/staff/login).

## Try the new improvements

1. Sign in as the customer. Join the waitlist for a full date, then open **My waitlist** to see an offer. Try rescheduling an upcoming visit to see nearby times.
2. Sign in as staff. In **Calendar**, open the seven day capacity view. Add and check in a walk in to see the estimated wait.
3. Sign in as owner. In **Settings** and **Team & chairs**, preview schedule changes. In the daily report, review service trends and download the CSV.

The local demo uses simulated GCash. No money moves and demo email reminders are not sent. Use fictional payment references such as `SIM812345`.

## Screenshots

![Mobile homepage](screenshots/home-390.png)

![About page](screenshots/about-1440.png)

![Journal](screenshots/journal-1440.png)

![Haircut guide](screenshots/style-guide-1440.png)

![Booking form](screenshots/booking-390.png)

![Confirmed booking](screenshots/confirmed-390.png)

![Staff calendar](screenshots/calendar-1440.png)

![Deposit review](screenshots/requests-1440.png)

[Developer notes](docs/setup-and-launch.md)
