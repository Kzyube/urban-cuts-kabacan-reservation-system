import { randomUUID } from 'node:crypto'
export const dynamic = 'force-static'
// Only an inert, public document travels with the worker. Never cache account or booking traffic.
const offline = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Offline · LibreBarber</title><style>
body{margin:auto;max-width:27rem;padding:12vh 1.5rem;background:#f5f3e9;color:#132044;font:1rem/1.6 system-ui}
h1{font-size:2.5rem;line-height:1.1;letter-spacing:-.04em}a{display:inline-block;font-weight:700;padding:14px 16px;color:#2448ed}
a:first-of-type{background:#2448ed;color:white;border-radius:8px}strong{border-left:6px solid #2448ed;padding-left:12px}
</style><main><strong>Offline</strong><h1>Let’s reconnect.</h1><p>Live availability and private visit details need a connection. If you just submitted a booking, check My bookings before trying again.</p><a href="">Try again</a><a href="/bookings">My bookings</a></main></html>`
export function GET() {
  // The browser compares these bytes to spot a new build.
  const build = process.env.NODE_ENV === 'development' ? 'dev' : randomUUID()
  const worker = `// LibreBarber ${build}
 self.addEventListener('fetch',event=>{
   const req=event.request
   if(req.mode!=='navigate'||req.method!=='GET'||new URL(req.url).origin!==self.location.origin)return
   event.respondWith(fetch(req).catch(()=>new Response(${JSON.stringify(offline)},{
     status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"}
   })))
 })
 self.addEventListener('push',event=>event.waitUntil(self.registration.showNotification('Visit reminder',{body:'Open My bookings to check your upcoming visit.',icon:'/app-icon/192',tag:'visit-reminder'})))
 self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil(self.clients.openWindow('/bookings'))})
 self.addEventListener('message',event=>{if(event.data==='activate-update')event.waitUntil(self.skipWaiting())})
 self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
 `
  return new Response(worker, {
    headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-cache' },
  })
}
