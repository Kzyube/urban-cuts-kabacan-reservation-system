import type { NextConfig } from 'next'
const config: NextConfig = {
  ...(process.env.LIBREBARBER_STANDALONE === '1' ? { output: 'standalone' as const } : {}),
  poweredByHeader: false,
  devIndicators: false,
  outputFileTracingExcludes: {
    '/*': ['./.local/**', './Urban-Cuts-*', './screenshots/**', './.taste-skill/**'],
  },
  serverExternalPackages: ['postgres', 'sharp'],
  experimental: { cpus: 2 },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          {
            key: 'Content-Security-Policy',
            value:
              "default-src 'self'; img-src 'self' data: blob:; font-src 'self'; script-src 'self' 'unsafe-inline'" +
              (process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '') +
              "; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; frame-ancestors 'none'; form-action 'self'; base-uri 'self'",
          },
        ],
      },
      {
        source: '/((?!_next/static).*)',
        headers: [
          { key: 'Cache-Control', value: 'private, no-store' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
    ]
  },
}
export default config
