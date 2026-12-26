# Where LibreBarber is going

[Try the web app](README.md#run-the-demo) · [See recent changes](CHANGELOG.md) · [Propose an idea](https://github.com/libresuitex/librebarber/issues/new?template=feature.yml)

Owners can now [customize a shop](docs/shop-setup.md) without editing source files. This is a working plan. We have no announced release dates.

```mermaid
flowchart TD
  A["Today · Browser reservations"] --> B["Available · Business setup wizard"]
  B --> C["Available · Self-hosting and recovery"]
  B --> D["Available · Installable web app"]
  C --> E["Pilot with shop owners"]
  D --> E
  E --> F["Desktop"]
  E --> G["Android"]
  E --> H["iOS"]
  style A fill:#2546ed,color:#fff,stroke:#2546ed
  style C fill:#d7ff43,color:#122142,stroke:#122142
  style D fill:#d7ff43,color:#122142,stroke:#122142
  style B fill:#d7ff43,color:#122142,stroke:#122142
```

## Choose a track

[Shop setup](#shop-setup) · [Hosting](#hosting) · [Apps](#apps) · [Pilot](#pilot)

### Shop setup

<details open>
<summary><strong>Available on main</strong> · Set up a second shop</summary>

- Choose a name, logo, colors, contact details and local time zone.
- Configure currency, deposits, payment choices, cancellation rules and service defaults.
- Test the customer journey, receipts and calendar exports before accepting bookings.

**Still planned** · Daylight-saving time support, more translations and a shared view across independently managed locations.

</details>

### Hosting

<details>
<summary><strong>Available on main</strong> · Run and recover a private shop</summary>

- [Start with Compose](docs/self-hosting.md), generate settings, apply tracked migrations and create the first owner.
- [Rehearse recovery](docs/self-hosting.md#backup-and-recovery) on an empty database and verify private images. Preserve Supabase Auth identities separately.
- [Hosting checks](https://github.com/libresuitex/librebarber/actions/workflows/hosting.yml) exercise Docker restart, database outages and a disposable Supabase stack. The [main test suite](https://github.com/libresuitex/librebarber/actions/workflows/ci.yml) runs booking races and permissions against a restored database.

**Still planned** · Test a complete hosted recovery with the operator’s identity backups, evaluate alternative providers and measure recovery time with a larger shop.

</details>

### Apps

![Concepts for desktop, Android and iOS](docs/media/roadmap.webp)

The [installable web app](docs/mobile.md) now supports shop branding, safe draft recovery, optional visit reminders and update prompts. Next we’ll test home-screen launch, screen readers and notification delivery on physical devices. Native apps remain concepts.

| Future concept | First task to validate |
| --- | --- |
| Desktop for Windows, macOS and Linux | Run the front desk through a full shift with appointments and walk-ins. |
| Android | Accept a waitlist offer before it expires. |
| iOS | Rebook a favorite service and save the confirmed time to a calendar. |

### Pilot

Run a simulated shift with shop owners before prioritizing native apps. Record missed steps, accessibility barriers and confusing labels. Review data handling, permissions and backup recovery before any live trial.

[Share your shop workflow](https://github.com/libresuitex/librebarber/issues/new?template=feature.yml) using fictional examples or [contribute a change](CONTRIBUTING.md).
