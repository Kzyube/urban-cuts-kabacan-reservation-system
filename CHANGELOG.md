# Changelog

[Full commit history](https://github.com/libresuitex/librebarber/commits/main/) · [Published releases](https://github.com/libresuitex/librebarber/releases)

## Unreleased

These changes are on `main`. The project has no published release yet. Use a commit SHA to identify the code you tested.

### Mobile and installation · Phase 4

- [Install LibreBarber](docs/mobile.md) using the shop’s logo, colors and name. Updates wait for you to reload.
- Added a mobile time summary, role-specific staff shortcuts, keyboard focus management, larger touch targets and deferred loading for owner tools.
- Added offline guidance and short-lived draft recovery. Always select a fresh slot after resuming.
- Added optional Web Push reminders for confirmed account visits. Apply the [device migration](supabase/migrations/20261227000100_device_reminders.sql) before upgrading. Push is off by default.

### Self-hosting and recovery · Phase 3

- [Private installation guide](docs/self-hosting.md) for Docker Compose, external PostgreSQL and Node hosts. Generated settings keep administrator credentials out of the web container and start with live features disabled.
- Added installation checks, guided first-owner setup, migration planning and checksums, health probes and a portable maintenance command.
- [Shop snapshots](docs/self-hosting.md#backup-and-recovery) include referenced private QR images. Recovery requires a separate empty app database. Back up Supabase Auth separately. Existing operators should keep their original migration workflow.
- Added [Docker and Supabase tests](https://github.com/libresuitex/librebarber/actions/workflows/hosting.yml) and a repeat of the database suite on restored data.

### Stability and performance · Phase 2.5

- Fixed waitlist checkout, rescheduling alerts, future-day check-in, calendar dates, slot intervals and filtered report totals.
- Preserved unsaved settings, improved long shop names on small screens and reduced full-page reloads and unnecessary database work.

### Changed

- Rebranded the reservation system as LibreBarber with a new monogram, updated sign-in emails, receipt names and calendar downloads.
- Replaced the original shop details with a fictional demo location and refreshed the sample appointments. Existing accounts keep their credentials.
- New booking references start with `LB-`. Owner recovery and calendar imports still support earlier bookings.

### Fixed

- [Visual calendar](https://github.com/libresuitex/librebarber/commit/eb19b47) now shows active barbers and their appointments. A browser test covers switching between barbers, opening a visit and returning to the agenda.

### Added

- [Shop setup](docs/shop-setup.md) with an owner-only wizard, custom colors, logo, cover image, homepage copy, branch links and English or Filipino booking labels.
- Configurable currency, fixed-offset time zones, in-shop payment choices, booking terms, email introductions and branded receipts.
- Private owner exports, imported contact lookup and service imports with staff assignment checks.

- [Automated checks](.github/workflows/ci.yml) for code quality, production builds, browser flows and demo compatibility across Windows, macOS and Linux.
- [Weekly dependency proposals](.github/dependabot.yml), [private vulnerability reporting](SECURITY.md), issue forms and [contributor guidance](CONTRIBUTING.md).

**Upgrade note** · Apply the [pending migrations](docs/shop-setup.md#upgrading-an-existing-installation) before running the new code on a hosted database. Local demos migrate at startup.

### Earlier development milestones

| Area | Change |
| --- | --- |
| Booking | [Waitlist offers](https://github.com/libresuitex/librebarber/commit/0c54a93) protect a barber and chair during checkout. |
| Customer updates | [Closure notifications](https://github.com/libresuitex/librebarber/commit/a67c7e3) offer an alternative date to eligible customers. |
| Front desk | [Queue estimates](https://github.com/libresuitex/librebarber/commit/6e82efe) use recent service times. [Daily exports](https://github.com/libresuitex/librebarber/commit/8fce28a) support barber and service filters. |
| Self-hosting | [Scheduled maintenance](https://github.com/libresuitex/librebarber/commit/5e476e4) can run outside Netlify. |
| Community | The project adopted the [MIT license](LICENSE) and added a [guided demo](docs/trailer.md). |

## Version history

When a release is approved, move the corresponding entries into a dated version section. Link the tag and document any migration, configuration or recovery steps. Keep upcoming changes under **Unreleased**.
