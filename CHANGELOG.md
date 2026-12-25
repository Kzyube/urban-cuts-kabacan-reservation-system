# Changelog

[Full commit history](https://github.com/Kzyube/urban-cuts-kabacan-reservation-system/commits/main/) · [Published releases](https://github.com/Kzyube/urban-cuts-kabacan-reservation-system/releases)

## Unreleased

These changes are on `main`. The project has no published release yet. Use a commit SHA to identify the code you tested.

### Fixed

- [Visual calendar](https://github.com/Kzyube/urban-cuts-kabacan-reservation-system/commit/eb19b47) now shows active barbers and their appointments. A browser test covers switching between barbers, opening a visit and returning to the agenda.

### Added

- [Automated checks](.github/workflows/ci.yml) for code quality, production builds, browser flows and demo compatibility across Windows, macOS and Linux.
- [Weekly dependency proposals](.github/dependabot.yml), [private vulnerability reporting](SECURITY.md), issue forms and [contributor guidance](CONTRIBUTING.md).

### Earlier development milestones

| Area | Change |
| --- | --- |
| Booking | [Waitlist offers](https://github.com/Kzyube/urban-cuts-kabacan-reservation-system/commit/0c54a93) protect a barber and chair during checkout. |
| Customer updates | [Closure notifications](https://github.com/Kzyube/urban-cuts-kabacan-reservation-system/commit/a67c7e3) offer an alternative date to eligible customers. |
| Front desk | [Queue estimates](https://github.com/Kzyube/urban-cuts-kabacan-reservation-system/commit/6e82efe) use recent service times. [Daily exports](https://github.com/Kzyube/urban-cuts-kabacan-reservation-system/commit/8fce28a) support barber and service filters. |
| Self-hosting | [Scheduled maintenance](https://github.com/Kzyube/urban-cuts-kabacan-reservation-system/commit/5e476e4) can run outside Netlify. |
| Community | The project adopted the [MIT license](LICENSE) and added a [guided demo](docs/trailer.md). |

## Version history

When a release is approved, move the corresponding entries into a dated version section. Link the tag and document any migration, configuration or recovery steps. Keep upcoming changes under **Unreleased**.
