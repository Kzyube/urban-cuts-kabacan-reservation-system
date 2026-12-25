# Contributing

Thanks for helping improve Urban Cuts. Start with a focused issue or pull request and describe the shop problem your change solves.

## Run the demo

Install Node.js 24, then run:

```text
npm ci
npm run dev
```

The demo creates its own local PostgreSQL database and fictional accounts. Never use the demo seed with a real shop database.

## Before opening a pull request

Run the checks relevant to your change:

```text
npm run lint
npm run typecheck
npm test
npm run test:db
npm run build
```

Database tests need the local demo database. Start it with `npm run db:local` first if it is stopped. Browser tests use Playwright; see the verification section in [setup notes](docs/setup-and-launch.md).

## Keep in mind

- Add database changes as a new migration under `supabase/migrations`.
- Preserve booking concurrency checks and server-side role/ownership checks.
- Do not commit `.env.local`, passwords, private booking links, customer data, or real GCash details.
- Keep third-party image credits and licenses in [docs/image-credits.md](docs/image-credits.md).
