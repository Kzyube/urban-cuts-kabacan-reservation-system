export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { startExpiry } = await import('./lib/local-expiry')
    startExpiry()
  }
}
