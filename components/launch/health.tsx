import { useState, useEffect } from 'react'
import type { StageProps } from './stages'
export function Health({ d, next }: StageProps) {
  const [attempt, check] = useState(0)
  const [result, show] = useState<'testing' | 'ready' | 'failed'>('testing')
  useEffect(() => {
    const request = new AbortController()
    async function probe() {
      try {
        const res = await fetch('/health/ready', {
          cache: 'no-store',
          signal: AbortSignal.any([request.signal, AbortSignal.timeout(9000)]),
        })
        if (!request.signal.aborted) show(res.status === 204 ? 'ready' : 'failed')
      } catch {
        if (!request.signal.aborted) show('failed')
      }
    }
    void probe()
    return () => request.abort()
  }, [attempt])
  return (
    <>
      <p>We’ll check your connection before you enter any shop details.</p>
      <div className="panel stack" role="status">
        <strong>✓ Owner access confirmed</strong>
        <strong>✓ {d.shop.demo ? 'Sample shop connected' : 'Shop settings loaded'}</strong>
        <strong>
          {result === 'testing'
            ? 'Checking server and database…'
            : result === 'ready'
              ? '✓ Server and database ready'
              : 'Connection check failed'}
        </strong>
      </div>
      {result === 'failed' ? (
        <>
          <p>
            Check your internet connection and retry. If this continues, check the database address and
            private settings with your host.
          </p>
          <a
            href="https://libresuitex.github.io/LibreBarber-Docs/#help"
            target="_blank"
            rel="noreferrer"
          >
            Open installation help ↗
          </a>
          <button
            className="btn"
            onClick={() => {
              show('testing')
              check(attempt + 1)
            }}
          >
            Check again
          </button>
        </>
      ) : (
        <button className="btn" disabled={result !== 'ready'} onClick={next}>
          Continue
        </button>
      )}
      <p className="setup-note">
        This checks the installation. Email delivery and real payments still need separate checks.
      </p>
    </>
  )
}
