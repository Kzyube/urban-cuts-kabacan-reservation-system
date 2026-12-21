# Urban Cuts Kabacan

A barbershop reservation system. Customers choose a haircut and time. Staff manage bookings, walk-ins and simulated GCash deposits.

![Desktop homepage](screenshots/home-1440.png)

## Try it on Windows

1. Install [WSL](https://learn.microsoft.com/windows/wsl/install) and Ubuntu. Restart if Windows asks.
2. Open Ubuntu and install [Node.js 24](https://nodejs.org/en/download) and Git **inside Ubuntu**.
3. Run these commands in Ubuntu.

```bash
git clone https://github.com/Kzyube/urban-cuts-kabacan-reservation-system.git
cd urban-cuts-kabacan-reservation-system
npm ci
npm run db:local
npm run seed
npm run dev
```

4. Open [http://127.0.0.1:3000](http://127.0.0.1:3000) in your Windows browser. Keep Ubuntu running while testing.

Next time, run `npm run db:local` and `npm run dev` from the project folder. Skip the seed step.

## Demo login

Open [Staff sign-in](http://127.0.0.1:3000/staff/login).

| Role       | Email              |
| ---------- | ------------------ |
| Owner      | owner@example.test |
| Shift lead | marco@example.test |
| Barber     | luis@example.test  |

Password for all demo accounts is `DemoCuts!2026`.

## What to test

1. Book a haircut as a guest. Save the private link.
2. Choose **Request without a deposit** or use a fictional GCash reference such as `SIM812345`.
3. Sign in as owner in another browser or private window. Open **Requests & deposits** to approve or verify.
4. Open **Calendar** to add a walk-in.

GCash is simulated. No real payments are made. Use fictional customer details.

## Screenshots

![Mobile homepage](screenshots/home-390.png)

![Booking form](screenshots/booking-390.png)

![Confirmed booking](screenshots/confirmed-390.png)

![Staff calendar](screenshots/calendar-1440.png)

![Deposit review](screenshots/requests-1440.png)

## More

- [Supabase setup, tests and launch notes](docs/setup-and-launch.md)
- Run `npm test` for unit tests.
- The app has not been deployed to production.
