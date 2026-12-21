import { db, demo } from './db'
// Hosted Supabase uses pg_cron. The standalone demo has no extension daemon.
export function startExpiry() {
  if (!demo()) return
  const timer = setInterval(() => {
    void db`select uc.expire_visits()`.catch(() =>
      console.error('Local booking expiry unavailable. Will retry.'),
    )
  }, 60000)
  timer.unref()
}
