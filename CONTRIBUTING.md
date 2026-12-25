# Contributing to Urban Cuts

Start with a shop problem you can describe in one sentence. A confusing button, a missing setup step or an appointment that disappears from the calendar all make useful starting points.

[Report a bug](https://github.com/Kzyube/urban-cuts-kabacan-reservation-system/issues/new?template=bug.yml) · [Suggest a feature](https://github.com/Kzyube/urban-cuts-kabacan-reservation-system/issues/new?template=feature.yml) · [Community standards](CODE_OF_CONDUCT.md) · [Report privately](SECURITY.md)

## Your first change

1. [Browse issues](https://github.com/Kzyube/urban-cuts-kabacan-reservation-system/issues). Discuss large changes first so maintainers can flag scheduling or permission constraints.
2. Fork the repository. Clone your fork using GitHub Desktop or Git and open the project folder. Install [Node.js 24](https://nodejs.org/en/download).
3. Create a branch in GitHub Desktop or run `git switch -c fix/calendar-filter`. Choose a name that describes your change.
4. Run `npm ci`, then `npm run dev`. Try the [demo accounts and booking walkthrough](README.md#demo-accounts). Use fictional details and a separate checkout for real infrastructure.
5. Reproduce the issue, make one focused change and verify the result. For a bug, add a test that fails on the original behavior.
6. Review the diff, commit only intended files and push the branch to your fork. Open a pull request against upstream `main`. Include the issue, expected behavior, checks and any limitations.

## Pick checks for your change

Run commands from the repository root. Stop the development server before building. Keep the local database running for database and browser tests.

| Change | Checks |
| --- | --- |
| Documentation | Preview Markdown, check links and confirm commands match the project. |
| Application code | `npm run lint`, `npm run typecheck`, `npm test` |
| Data, permissions or scheduling | `npm run db:local`, then `npm run test:db` |
| Browser flows | `npm run db:local`, `npm run build`, `npx playwright install chromium`, then `npm run test:browser` |

Use `npm run db:stop` when finished. Tests create disposable databases. Browser tests also refresh files under `screenshots/`. Review those changes separately. See [verification notes](docs/setup-and-launch.md#verification) for browser and hosted integration checks.

## Protect the shop

- Add a new ordered migration under `supabase/migrations/` for schema changes. Explain upgrade and recovery steps.
- Preserve server-side role and ownership checks. Test competing bookings for both the barber and chair.
- Keep credentials, private links, real payment details and customer records out of code, logs and screenshots. Never seed a live database.
- Preserve [third-party credits](docs/image-credits.md) when changing media.
