<p align="center">
  <a href="docs/trailer.md">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/poster.webp">
      <img src="docs/media/preview.webp" width="100%" alt="Urban Cuts Kabacan · A 28-second looping preview follows a haircut booking from the customer’s phone to the front desk. Open the written walkthrough.">
    </picture>
  </a>
</p>

<p align="center">
  <strong><a href="https://github.com/Kzyube/urban-cuts-kabacan-reservation-system/raw/refs/heads/main/docs/media/trailer.mp4">▶ Trailer with sound (MP4)</a></strong> &nbsp;·&nbsp;
  <a href="docs/trailer.md#follow-the-booking">Read the walkthrough</a> &nbsp;·&nbsp;
  <a href="#run-the-demo">Run the demo</a> &nbsp;·&nbsp;
  <a href="#roadmap">Roadmap</a> &nbsp;·&nbsp;
  <a href="#contribute">Contribute</a>
</p>

**Urban Cuts Kabacan** is an open source reservation system for barbershops. Before offering a time, it checks that a qualified barber and the right chair are free for the full service, including cleanup. Online bookings and walk-ins share one schedule.

## Inside the shop

| [![Customer homepage with haircut and booking options](screenshots/home-1440.png)](screenshots/home-1440.png) | [![Staff agenda with times, customers, barbers, chairs and booking status](docs/media/agenda.webp)](docs/media/agenda.webp) |
| ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **For customers** · Choose a cut, pick a barber and book as a guest. Keep a private link to reschedule.       | **For staff** · Check arrivals, estimate walk-in waits and match GCash deposits against the shop’s records.                 |

<details>
<summary><strong>Follow a 10 AM appointment</strong> · View five demo screens</summary>

<p align="center">
  <a href="docs/media/choose.webp"><img src="docs/media/choose.webp" width="31%" alt="Regular haircut with Marco selected"></a>
  <a href="docs/media/time.webp"><img src="docs/media/time.webp" width="31%" alt="10 AM selected from Marco’s available times"></a>
  <a href="docs/media/booked.webp"><img src="docs/media/booked.webp" width="31%" alt="Confirmation with a ₱50 deposit and ₱70 due at the shop"></a>
</p>

Staff [verify the deposit](docs/media/review.webp) before Alex gets a receipt. At closing time, the owner can [filter the daily report](docs/media/report.webp) and export the visits as a CSV.

[Haircut guide](screenshots/style-guide-1440.png) · [About the shop](screenshots/about-1440.png) · [Journal](screenshots/journal-1440.png) · [All screenshots](screenshots)

</details>

### What’s new

- **Waitlist** · Each offer holds a barber and chair for 30 minutes. A [scheduled job](docs/setup-and-launch.md#scheduled-jobs-and-optional-customer-email) passes expired offers to the next eligible customer.
- **Opt-in emails** · Send openings, closure updates, booking changes and reminders. Owners can filter and retry reminders.
- **Staff planning** · See each barber’s weekly capacity and estimate waits from recent haircut times.

## Run the demo

Install [Node.js 24](https://nodejs.org/en/download). Choose **Code → Download ZIP** and extract it. Open the folder containing `package.json` in Command Prompt (Windows x64) or Terminal (macOS or Linux).

```sh
npm ci
npm run dev
```

Open [Urban Cuts](http://127.0.0.1:3000). The demo creates its own database and sample accounts. Press **Ctrl+C** to stop.

### Demo accounts

Use `DemoCuts!2026` for all four accounts. GCash is simulated. Try `SIM812345` as a reference. The demo sends no email.

| Role       | Email                   | Sign in                                    |
| ---------- | ----------------------- | ------------------------------------------ |
| Customer   | `customer@example.test` | [Account](http://127.0.0.1:3000/account)   |
| Owner      | `owner@example.test`    | [Staff](http://127.0.0.1:3000/staff/login) |
| Shift lead | `marco@example.test`    | [Staff](http://127.0.0.1:3000/staff/login) |
| Barber     | `luis@example.test`     | [Staff](http://127.0.0.1:3000/staff/login) |

**Try both sides of a booking**

1. Sign in as the customer. [Pick a time](http://127.0.0.1:3000/book), enter a sample number like `09000000427`, choose **Request without a deposit** and select **Send request**.
2. Open a private browser window and sign in as owner. In **Requests & deposits**, select the booking and choose **Approve request**.
3. Refresh [My bookings](http://127.0.0.1:3000/bookings) in the first window to see the confirmation.

## Roadmap

You can book and manage visits in a browser today. **Next up** is an installable web app that opens from your home screen.

![Concept art for a desktop calendar, Android haircut picker and iOS booking confirmation](docs/media/roadmap.webp)

| App concept                         | What we want to make easier                                               |
| ----------------------------------- | ------------------------------------------------------------------------- |
| **Desktop** · Windows, macOS, Linux | Keep appointments, walk-ins and chair assignments open at the front desk. |
| **Android**                         | Pick a favorite barber and respond to a waitlist opening on the go.       |
| **iOS**                             | Rebook a previous cut and add the confirmed time to a calendar.           |

These apps are in planning. We haven’t set release dates. [Tell us which device your shop uses](https://github.com/Kzyube/urban-cuts-kabacan-reservation-system/issues/new).

<details>
<summary><strong>Developer roadmap</strong> · Hosting, integrations and accessibility</summary>

- Verify Docker builds and simplify setup for shops with multiple locations.
- Add more options for sign-in, private file storage and email.
- Improve keyboard navigation, screen reader support and translations.

</details>

## Host your own shop

Run the Next.js app on Node.js or Netlify. The [Dockerfile](Dockerfile) still needs verification. Reservations require **PostgreSQL**. Production sign-in and private QR storage use **Supabase**. Both can be managed or self-hosted.

[Deployment guide](docs/setup-and-launch.md) · [Waitlist automation and email setup](docs/setup-and-launch.md#scheduled-jobs-and-optional-customer-email) · [How booking conflicts are prevented](docs/setup-and-launch.md#how-reservations-stay-consistent)

## Contribute

**Shop owners** · [Share a workflow or report a bug](https://github.com/Kzyube/urban-cuts-kabacan-reservation-system/issues/new). Use fictional examples. Keep customer details, private links, real payment references and secrets out of reports.

**Developers and writers** · [Browse issues](https://github.com/Kzyube/urban-cuts-kabacan-reservation-system/issues), read the [contributor guide](CONTRIBUTING.md) and open a focused pull request with the checks you ran.

---

<p align="center">
  Built by <a href="https://github.com/Kzyube"><strong>Kzyube</strong></a> &nbsp;·&nbsp;
  <a href="LICENSE">MIT License</a> &nbsp;·&nbsp;
  <a href="docs/image-credits.md">Media credits and terms</a>
</p>
