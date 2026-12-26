import { defaults, readableBrand } from '@/lib/business'
import { ProfileForm } from './profile'
import type { StageProps } from './stages'
const palettes = [
  ['Cobalt', defaults.primary, defaults.accent],
  ['Pine', '#104638', '#f1dbab'],
  ['Plum', '#4b2443', '#ffddc7'],
  ['Midnight', '#172132', '#a9def9'],
]
export function Appearance(stage: StageProps) {
  return (
    <ProfileForm stage={stage} fields={['primary', 'accent', 'headline', 'secondLine']}>
      {({ values: v, update }) => (
        <>
          <div className="brand-sample" style={{ backgroundColor: v.primary }}>
            <span>{v.name}</span>
            <strong>
              {v.headline}
              <br />
              <span style={{ color: v.accent }}>{v.secondLine}</span>
            </strong>
          </div>
          <div className="palette-list">
            {palettes.map(([name, primary, accent]) => (
              <button
                key={name}
                type="button"
                aria-pressed={v.primary === primary && v.accent === accent}
                style={{ backgroundColor: primary, color: accent }}
                onClick={() => update({ primary, accent })}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="fields">
            <label>
              Main color
              <input
                type="color"
                value={v.primary}
                onChange={(e) => update({ primary: e.target.value })}
              />
            </label>
            <label>
              Accent color
              <input
                type="color"
                value={v.accent}
                onChange={(e) => update({ accent: e.target.value })}
              />
            </label>
          </div>
          <p role="status">
            {readableBrand(v.primary, v.accent)
              ? '✓ These colors are easy to read.'
              : 'Choose a darker main color or a brighter accent before saving.'}
          </p>
          <label>
            Homepage headline
            <input
              required
              maxLength={20}
              value={v.headline}
              onChange={(e) => update({ headline: e.target.value })}
            />
          </label>
          <label>
            Second line
            <input
              required
              maxLength={20}
              value={v.secondLine}
              onChange={(e) => update({ secondLine: e.target.value })}
            />
          </label>
        </>
      )}
    </ProfileForm>
  )
}
