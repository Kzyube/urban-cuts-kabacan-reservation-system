import { currencies, offsets } from '@/lib/business'
import type { StageProps } from './stages'
import { ProfileForm } from './profile'
export function Region(stage: StageProps) {
  const { shop, regionLocked } = stage.d
  return (
    <ProfileForm stage={stage} fields={['language', 'zone', 'currency']}>
      {({ values: v, update }) => (
        <>
          <p>Times follow the shop’s clock, even when customers book from another country.</p>
          <label>
            Customer navigation and booking language
            <select value={v.language} onChange={(e) => update({ language: e.target.value })}>
              <option value="en">English</option>
              <option value="fil">Filipino</option>
            </select>
          </label>
          <label>
            Currency
            <select
              disabled={regionLocked}
              value={v.currency}
              onChange={(e) => update({ currency: e.target.value })}
            >
              {currencies.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Shop time zone
            <select value={v.zone} onChange={(e) => update({ zone: e.target.value })}>
              {Object.keys(offsets).map((zone) => (
                <option
                  disabled={regionLocked && offsets[zone] !== offsets[shop.profile.zone]}
                  value={zone}
                  key={zone}
                >
                  {zone.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
          </label>
          <p>
            {regionLocked
              ? 'An existing booking or waitlist entry locks the currency and time offset.'
              : 'Choose before your first booking or waitlist entry. Only time zones with a fixed offset are supported.'}
          </p>
          {v.currency !== shop.profile.currency && (
            <label className="check">
              <input type="checkbox" name="confirmPrices" required />I understand that prices keep the
              same numbers without conversion. I will review them before opening. GCash will be disabled.
            </label>
          )}
        </>
      )}
    </ProfileForm>
  )
}
