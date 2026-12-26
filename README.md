# LibreBarber

**Barbershop owners, start here.** Take online bookings and manage walk-ins on one schedule. LibreBarber is free and open source. Hosting may cost extra.

[![Set up my barbershop](docs/media/start.svg)](https://libresuitex.github.io/LibreBarber-Docs/)

1. **On a computer**, have your business email ready. Open the [installation guide](https://libresuitex.github.io/LibreBarber-Docs/) and choose **Start online setup**.
2. **Follow the pictures.** Nine steps show you how to create the accounts you need and put your booking site online.
3. **Sign in as the owner.** The [welcome screen](docs/shop-setup.md#guided-setup) walks you through your hours, services and prices. Try a practice booking before you open to customers.

[Try the demo on your computer](#run-the-demo) · [Download the guide (PDF)](https://libresuitex.github.io/LibreBarber-Docs/LibreBarber-Manual.pdf) · [Get setup help](https://libresuitex.github.io/LibreBarber-Docs/#help)

<p align="center">
  <a href="docs/trailer.md">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/poster.webp">
      <img src="docs/media/preview.webp" width="100%" alt="LibreBarber · A 28-second looping preview follows a haircut booking from the customer’s phone to the front desk. Open the written walkthrough.">
    </picture>
  </a>
</p>

<p align="center">
  <strong><a href="https://github.com/libresuitex/librebarber/raw/refs/heads/main/docs/media/trailer.mp4">▶ Trailer with sound (MP4)</a></strong> &nbsp;·&nbsp;
  <a href="docs/trailer.md#follow-the-booking">Read the walkthrough</a> &nbsp;·&nbsp;
  <a href="docs/mobile.md">Add to home screen</a> &nbsp;·&nbsp;
  <a href="docs/self-hosting.md">Self-host</a> &nbsp;·&nbsp;
  <a href="#roadmap">Roadmap</a> &nbsp;·&nbsp;
  <a href="#contribute">Contribute</a>
</p>

<p align="center">
  <a href="https://github.com/libresuitex/librebarber/actions/workflows/ci.yml"><img alt="CI on main" src="https://github.com/libresuitex/librebarber/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="#run-the-demo"><img alt="Demo on Windows, macOS and Linux" src="https://img.shields.io/badge/Demo-Windows%20%7C%20macOS%20%7C%20Linux-2546ED"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/License-MIT-D7FF43"></a>
</p>

## Inside the shop

Before offering a time, LibreBarber checks that a qualified barber and the right chair are free for the full service, including cleanup.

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

- **[Install the web app](docs/mobile.md)** · Put your shop on the home screen, resume an interrupted booking and opt in to visit reminders on supported devices. Live availability always comes from the shop.
- **Run your own shop** · [Set up Docker Compose](docs/self-hosting.md), verify the database connection and create your first owner account. The two-command demo stays the same.
- **Recover a shop** · [Restore a snapshot](docs/self-hosting.md#backup-and-recovery) to a separate database. Our tests repeat the booking races and permission checks after recovery.
- **LibreBarber by [LibreSuiteX](https://github.com/libresuitex)** · The demo now uses a fictional shop, the striped LB logo and new booking references. Existing bookings and custom shop profiles carry over. [Upgrade notes](docs/shop-setup.md#upgrading-an-existing-installation)
- **Your shop, your branding** · Open **Owner → Settings → Set up your shop** to preview colors, change public details and choose payment options. [See the setup guide](docs/shop-setup.md).
- **Bring your records** · Import contacts and services, look up a walk-in by phone and export your business data.
- **Visual calendar** · Barber columns are back. Filter by barber and open an appointment directly from the timeline.
- **Waitlist** · Each offer holds a barber and chair for 30 minutes. A [scheduled job](docs/setup-and-launch.md#scheduled-jobs-and-optional-customer-email) passes expired offers to the next eligible customer.
- **Opt-in emails** · Send openings, closure updates, booking changes and reminders. Owners can filter and retry reminders.
- **Staff planning** · See each barber’s weekly capacity and estimate waits from recent haircut times.

[Changelog](CHANGELOG.md) · [How booking works](docs/architecture.md) · [Get help](SUPPORT.md)

## Run the demo

Install [Node.js 24](https://nodejs.org/en/download). Choose **Code → Download ZIP** and extract it. Open the folder containing `package.json` in Command Prompt (Windows x64) or Terminal (macOS or Linux).

```sh
npm ci
npm run dev
```

Open [LibreBarber](http://127.0.0.1:3000). The demo creates its own database and sample accounts. Press **Ctrl+C** to stop.

### Demo accounts

Fresh demos use `LibreBarber!2026` for all four accounts. Existing demos keep their previous passwords. GCash is simulated. Try `SIM812345` as a reference. The demo sends no email.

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

**Setting up your own shop?** Sign in as the owner, then choose **Settings → Open guided setup**. Follow the [15 steps](docs/shop-setup.md#guided-setup) and try a practice booking before opening.

<details>
<summary><strong>See the same app with another shop’s branding</strong> · Pine theme and Filipino labels</summary>

[![Fictional North Studio homepage with a custom color scheme and Filipino booking labels](docs/media/north.webp)](docs/shop-setup.md)

[Open the owner setup guide](docs/shop-setup.md)

</details>

## Roadmap

You can now [customize a shop](docs/shop-setup.md) and [host it yourself](docs/self-hosting.md). The [installable web app](docs/mobile.md) is available. Next we plan to test on physical devices and run a simulated shift with shop owners.

![Concept art for a desktop calendar, Android haircut picker and iOS booking confirmation](docs/media/roadmap.webp)

| App concept                         | What we want to make easier                                               |
| ----------------------------------- | ------------------------------------------------------------------------- |
| **Desktop** · Windows, macOS, Linux | Keep appointments, walk-ins and chair assignments open at the front desk. |
| **Android**                         | Pick a favorite barber and respond to a waitlist opening on the go.       |
| **iOS**                             | Rebook a previous cut and add the confirmed time to a calendar.           |

[Explore the full roadmap](ROADMAP.md) · [Tell us which device your shop uses](https://github.com/libresuitex/librebarber/issues/new?template=feature.yml)

These apps are in planning. We haven’t set release dates.

## Host your own shop

For Netlify and Supabase, [follow the illustrated installation guide](https://libresuitex.github.io/LibreBarber-Docs/).

[Start with Docker Compose](docs/self-hosting.md) or run Next.js on a Node.js host or Netlify. Compose includes **PostgreSQL**. You still need managed or self-hosted **Supabase** for sign-in and private QR files.

New installations start with live bookings, GCash and reminder emails off. [See the automated hosting checks](https://github.com/libresuitex/librebarber/actions/workflows/hosting.yml).

[Deployment guide](docs/setup-and-launch.md) · [Waitlist automation and email setup](docs/setup-and-launch.md#scheduled-jobs-and-optional-customer-email) · [How booking conflicts are prevented](docs/setup-and-launch.md#how-reservations-stay-consistent)

## Contribute

**Shop owners** · [Suggest a feature](https://github.com/libresuitex/librebarber/issues/new?template=feature.yml) or [report a bug](https://github.com/libresuitex/librebarber/issues/new?template=bug.yml). Use fictional examples. Keep customer details, private links, real payment references and secrets out of reports.

**Developers and writers** · [Browse issues](https://github.com/libresuitex/librebarber/issues), read the [contributor guide](CONTRIBUTING.md) and open a focused pull request with the checks you ran.

[Community standards](CODE_OF_CONDUCT.md) · [Report a vulnerability privately](SECURITY.md) · [Troubleshoot the demo](SUPPORT.md)

---

<p align="center">
  Built by <a href="https://github.com/Kzyube"><strong>Kzyube</strong></a> &nbsp;·&nbsp;
  <a href="LICENSE">MIT License</a> &nbsp;·&nbsp;
  <a href="docs/image-credits.md">Media credits and terms</a>
</p>
