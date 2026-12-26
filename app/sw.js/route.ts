import { randomUUID } from 'node:crypto'
export const dynamic = 'force-static'
export function GET() {
  // The browser compares these bytes to spot a new build.
  const build = process.env.NODE_ENV === 'development' ? 'dev' : randomUUID()
  const worker = `// LibreBarber ${build}
 self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
 `
  return new Response(worker, {
    headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-cache' },
  })
}
