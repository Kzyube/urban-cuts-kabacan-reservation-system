'use client'
import { useState } from 'react'
import { api, useAction } from './ui'
const examples = {
  customers: [{ name: 'Alex Sample', phone: '+639000000123' }],
  services: [
    {
      id: 'beard-trim',
      name: 'Beard trim',
      chair: 'adult',
      price: 8000,
      deposit: 0,
      duration: 20,
      cleanup: 5,
      eligibility: 'All adults',
    },
  ],
}
export function DataTools({ refresh }: { refresh: () => Promise<void> }) {
  const [kind, select] = useState<keyof typeof examples>('customers')
  const [text, write] = useState('')
  const [phone, number] = useState('')
  const a = useAction()
  return (
    <details className="panel setup">
      <summary>Import and export</summary>
      <div className="stack">
        <p>
          Import a JSON array of up to 100 contacts or 30 services. Use only contacts you have permission
          to store. Existing phone numbers and service IDs are skipped.
        </p>
        <label>
          Import type
          <select
            value={kind}
            onChange={(e) => {
              select(e.target.value as keyof typeof examples)
              write('')
            }}
          >
            <option value="customers">Customer contacts</option>
            <option value="services">Services</option>
          </select>
        </label>
        <p>
          {kind === 'customers'
            ? 'Contacts are available by phone to owners creating walk-ins. No sign-in accounts are created.'
            : 'Use minor units for prices (8000 means 80.00). Assign skills in Team & chairs before making new services visible.'}
        </p>
        <button className="link" onClick={() => write(JSON.stringify(examples[kind], null, 2))}>
          Load sample
        </button>
        <label>
          JSON rows
          <textarea rows={7} value={text} onChange={(e) => write(e.target.value)} />
        </label>
        <button
          className="btn"
          disabled={!text || a.busy}
          onClick={() =>
            void a.run(async () => {
              let rows
              try {
                rows = JSON.parse(text)
              } catch {
                throw Error('Check the JSON syntax and try again.')
              }
              if (!Array.isArray(rows) || !rows.length) throw Error('Enter a list of records.')
              if (!window.confirm('Import ' + rows.length + ' ' + kind + '?')) return
              const result = await api<{ added: number; skipped: number }>('business-data', {
                operation: kind,
                rows,
              })
              write('')
              await refresh()
              a.say(result.added + ' added · ' + result.skipped + ' skipped')
            })
          }
        >
          Import records
        </button>
        <label>
          Remove an imported contact by phone
          <input type="tel" value={phone} onChange={(e) => number(e.target.value)} />
        </label>
        <button
          className="link"
          disabled={!phone || a.busy}
          onClick={() =>
            void a.run(async () => {
              if (!window.confirm('Remove this imported contact?')) return
              await api('business-data', { operation: 'forget', phone })
              number('')
              a.say('Removal processed.')
            })
          }
        >
          Remove contact
        </button>
        <hr />
        <p>
          Download public settings, hours, services and customer contacts as JSON. Keep this file
          private. Daily visit exports are in Daily report.
        </p>
        <button
          className="btn secondary"
          disabled={a.busy}
          onClick={() =>
            void a.run(async () => {
              const data = await api('business-data', { operation: 'export' })
              const link = document.createElement('a')
              link.href = URL.createObjectURL(
                new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
              )
              link.download = 'shop-data.json'
              link.click()
              setTimeout(() => URL.revokeObjectURL(link.href), 1000)
            })
          }
        >
          Export shop data
        </button>
        {a.feedback}
      </div>
    </details>
  )
}
