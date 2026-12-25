# Where Urban Cuts is going

[Try the web app](README.md#run-the-demo) · [See recent changes](CHANGELOG.md) · [Propose an idea](https://github.com/Kzyube/urban-cuts-kabacan-reservation-system/issues/new?template=feature.yml)

Our next goal is for a second barbershop to set up its own brand, hours and booking rules without editing source files. This is a working plan. We have no announced release dates.

```mermaid
flowchart TD
  A["Today · Browser reservations"] --> B["Next · Business setup wizard"]
  B --> C["Self-hosting and backups"]
  B --> D["Installable web app"]
  C --> E["Pilot with shop owners"]
  D --> E
  E --> F["Desktop"]
  E --> G["Android"]
  E --> H["iOS"]
  style A fill:#2546ed,color:#fff,stroke:#2546ed
  style B fill:#d7ff43,color:#122142,stroke:#122142
```

## Choose a track

[Shop setup](#shop-setup) · [Hosting](#hosting) · [Apps](#apps) · [Pilot](#pilot)

### Shop setup

<details open>
<summary><strong>Next milestone</strong> · Set up a second shop</summary>

- Let an owner choose a name, logo, colors, contact details and local time zone.
- Configure currency, deposits, payment choices, cancellation rules and service defaults.
- Preview customer pages, receipts, emails and calendar exports before accepting bookings.

**Ready when** a new owner can complete a fictional booking under their own brand and see the same price and time everywhere.

</details>

### Hosting

<details>
<summary><strong>For operators</strong> · Run and recover an installation</summary>

- Verify Docker builds and document a repeatable Compose setup.
- Test restoring PostgreSQL and private files into a separate environment.
- Evaluate alternative sign-in, storage and email providers.

**Ready when** a restored shop passes the same booking race and permission tests. See [current hosting options](docs/setup-and-launch.md).

</details>

### Apps

![Concepts for desktop, Android and iOS](docs/media/roadmap.webp)

Start with an installable web app. Test home-screen launch, keyboard navigation, screen readers and recovery from interrupted connections. Require server confirmation before showing a successful booking.

| Future concept | First task to validate |
| --- | --- |
| Desktop for Windows, macOS and Linux | Run the front desk through a full shift with appointments and walk-ins. |
| Android | Accept a waitlist offer before it expires. |
| iOS | Rebook a favorite service and save the confirmed time to a calendar. |

### Pilot

Run a simulated shift with shop owners before prioritizing native apps. Record missed steps, accessibility barriers and confusing labels. Review data handling, permissions and backup recovery before any live trial.

[Share your shop workflow](https://github.com/Kzyube/urban-cuts-kabacan-reservation-system/issues/new?template=feature.yml) using fictional examples or [contribute a change](CONTRIBUTING.md).
