import type { StageProps } from './stages'
import { ProfileForm } from './profile'
export function Contact(stage: StageProps) {
  return (
    <ProfileForm stage={stage} fields={['location', 'address', 'phone', 'facebook', 'directions']}>
      {({ values: v, update }) => (
        <>
          <p>
            Customers will see these details. Use a public business number and a link to your Facebook
            page or website.
          </p>
          <label>
            City or neighborhood
            <input
              required
              maxLength={60}
              value={v.location}
              onChange={(e) => update({ location: e.target.value })}
            />
          </label>
          <label>
            Shop address
            <input
              required
              maxLength={100}
              value={v.address}
              autoComplete="street-address"
              onChange={(e) => update({ address: e.target.value })}
            />
          </label>
          <label>
            Business phone (optional)
            <input
              type="tel"
              maxLength={24}
              value={v.phone}
              placeholder="+63 900 000 0000"
              onChange={(e) => update({ phone: e.target.value })}
            />
          </label>
          <label>
            Public contact page
            <input
              type="url"
              required
              pattern="https://.+"
              placeholder="https://…"
              maxLength={400}
              value={v.facebook}
              onChange={(e) => update({ facebook: e.target.value })}
            />
          </label>
          <label>
            Map link (optional)
            <input
              type="url"
              pattern="https://.+"
              placeholder="https://…"
              maxLength={400}
              value={v.directions}
              onChange={(e) => update({ directions: e.target.value })}
            />
          </label>
          <p>Links must start with https://. Check that your map pin points to the shop entrance.</p>
        </>
      )}
    </ProfileForm>
  )
}
