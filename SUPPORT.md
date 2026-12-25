# Getting help

[Demo and sign-in details](README.md#run-the-demo) · [Hosting guide](docs/setup-and-launch.md) · [Report a bug](https://github.com/Kzyube/urban-cuts-kabacan-reservation-system/issues/new?template=bug.yml)

This repository supports the software. For an appointment, refund or payment question, contact your barbershop directly. Never post a booking link or payment reference here.

## The demo won't start

1. Extract the ZIP first. Open the folder containing `package.json`. On Windows x64, type `cmd` in the File Explorer address bar and press Enter.
2. Run `node -v` and `npm -v`. If either command is missing, install [Node.js 24](https://nodejs.org/en/download) and reopen the terminal.
3. Run `npm ci`, then `npm run dev`. Wait for startup to finish before opening [the demo](http://127.0.0.1:3000).

| Symptom | What to try |
| --- | --- |
| PowerShell blocks `npm.ps1` | Use Command Prompt or run `npm.cmd ci` and `npm.cmd run dev` in PowerShell. |
| Missing embedded PostgreSQL package | Run `npm ci --include=optional` on the target computer. Avoid copying installed dependencies between operating systems. |
| Port 3000 is busy | Stop the other development server you started with Ctrl+C. Restart this demo on its default port. |
| Connection refused at 127.0.0.1:55439 | Follow the database steps below. |
| Separate demo environment required | Use a fresh folder for the demo. Keep any hosted configuration in its original checkout. |

### Check the local database

After stopping the demo, run `npm run db:local` from the same folder. If it reports **Ready on 127.0.0.1:55439**, run `npm run dev` again. A database you started separately stays running until you run `npm run db:stop`.

If startup fails, inspect `.local/postgres.log` for the first error. Another copy of the demo may already own port 55439. Stop that copy from its own folder. Keep `.local` and `.env.local` together. Deleting either can cause loss of access to local bookings.

## The app opens but something looks wrong

- **Wrong account or permissions** — Check the [role and sign-in page](README.md#demo-accounts). Use a private window to keep the staff session separate from the customer.
- **Missing appointment** — Check the date in Philippine time, clear the barber filter and open the agenda. Pending requests appear under **Requests & deposits**. Cancelled visits and no-shows stay off the visual timeline.
- **A time disappeared** — Another hold, break or cleanup period may now occupy the slot. Refresh availability before choosing again.
- **No email or real payment** — The local demo simulates GCash and sends no email. For a hosted shop, check [scheduled maintenance](docs/setup-and-launch.md#scheduled-jobs-and-optional-customer-email).

## Still stuck?

[Open a bug report](https://github.com/Kzyube/urban-cuts-kabacan-reservation-system/issues/new?template=bug.yml) with the OS, Node version, command, first redacted error and steps to reproduce. Keep environment files, complete logs, personal data and credentials private. Use [private reporting](SECURITY.md) for suspected vulnerabilities.
