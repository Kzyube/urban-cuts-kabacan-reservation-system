# Install LibreBarber

Open your shop’s HTTPS address in a browser. You can also [try the demo](../README.md#run-the-demo) on the computer running it. The local demo stays on that computer.

| Device | How to install |
| --- | --- |
| Android | Open the shop menu and tap **Install app**. You can also use **Install app** or **Add to Home screen** in the browser menu. |
| iPhone or iPad | In Safari, tap **Share → Add to Home Screen**. Choose **Open as Web App** if offered, then **Add**. |
| Windows, macOS or Linux | Select **Install app** in the homepage footer or use the browser’s install menu. In supported versions of Safari on Mac, choose **File → Add to Dock**. |

The installed app opens the same shop. Its name, icon and colors come from **Owner → Settings**. The browser controls installation, launch screens and when branding changes appear. If installation is unavailable, bookmark the site.

<p align="center">
  <img src="media/mobile-menu.png" width="39%" alt="The mobile menu with Install app and My bookings">
  <img src="media/mobile-time.png" width="39%" alt="The selected time, duration and price stay beside the Continue button">
</p>

## What if the connection drops?

- Keep the booking tab open. For up to 30 minutes, **Resume** on the booking page can recover the service, barber and day in that tab. Select a time again. **Discard** clears those choices.
- Names, phone numbers, payment details, exact times and private links stay out of the draft. The worker does not cache bookings or queue submissions.
- If you already submitted a booking, check **My bookings** before trying again. A request or a hold still needs confirmation.
- When an update is available, finish any changes before choosing **Reload now**. Choose **Later** to keep working.

## Optional visit reminders

On a personal device, sign in to **Account** and choose **Enable reminders** if offered. On iPhone or iPad, open the installed home screen app first. A generic reminder can appear during the hour before a confirmed account booking. Tap it to open **My bookings**. Reminders continue after sign-out. Turn them off in Account before sharing the device.

### For shop operators

1. Back up your shop and apply the [new migration](../supabase/migrations/20261227000100_device_reminders.sql) using your existing migration process. The standalone demo migrates automatically and keeps delivery disabled.
2. In a private terminal after `npm ci`, run `npx web-push generate-vapid-keys` once per installation. Store the key pair securely. Keep the private key on the server. Rotating keys requires visitors to subscribe again.
3. Add `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` (a monitored `mailto:` address) to the server environment. Keep `PUSH_ENABLED=false` until the shop approves delivery. For approved live operation set it to `true` and restart the app.
4. Use the [15-minute maintenance job](setup-and-launch.md#scheduled-jobs-and-optional-customer-email). Each run attempts up to 12 reminders. The server accepts supported Google, Mozilla, Apple and Windows push endpoints. Delivery depends on browser permissions, connectivity and provider availability. Push settings are separate from email.
5. Use a consenting test account before relying on notifications. Check subscription, receipt, cancellation and opt-out on a real device. Device addresses and delivery logs are excluded from shop snapshots. Re-enable reminders after a restore.

## Test the app

Run the [automated checks](setup-and-launch.md#verification). The mobile tests cover icon formats, menu focus, installation events, offline navigation, draft recovery and live availability. The database suite checks reminder permissions, duplicate schedulers and expired subscriptions using a simulated sender.

On physical devices, also check the installed icon, launch screen, large text, screen reader navigation, keyboard overlap, notification permissions and reopening after an update. Use fictional bookings and simulated payments.
