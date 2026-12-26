import { createClient, type Session } from '@supabase/supabase-js'
import { scryptSync, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { mkdir, writeFile } from 'node:fs/promises'
import { z } from 'zod'
import {
  audit,
  check,
  db,
  demo,
  digest,
  invalid,
  live,
  local,
  one,
  plan,
  randomToken,
  rate,
  string,
  transaction,
  type Input,
} from './db'
import { ownerOnly } from './admin'
import { normalizePhone } from './model'
import { role } from './schedule'
import { canManage } from './reservations'
import sharp from 'sharp'
const client = (admin = false) =>
  createClient(
    process.env.SUPABASE_URL!,
    admin ? process.env.SUPABASE_SERVICE_ROLE_KEY! : process.env.SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
  )
export async function setCookie(name: string, value: string, days = 30) {
  const jar = await cookies()
  jar.set('uc_' + name, value, {
    httpOnly: true,
    sameSite: 'lax',
    secure: !local(),
    path: '/',
    maxAge: days * 86400,
  })
}
async function save(session: Session) {
  await setCookie('access', session.access_token)
  await setCookie('refresh', session.refresh_token)
}
export async function identity() {
  const jar = await cookies(),
    access = jar.get('uc_access')?.value,
    refresh = jar.get('uc_refresh')?.value,
    guest = jar.get('uc_guest')?.value
  let uid: string | null = null
  if (demo()) {
    if (access) {
      const [s] =
        await db`select user_id from uc.sessions where digest=${digest(access)} and expires>now()`
      uid = s?.user_id ?? null
    }
  } else if (access && refresh) {
    const supa = client(),
      { data, error } = await supa.auth.getUser(access)
    if (!error) uid = data.user.id
    else {
      const { data } = await supa.auth.refreshSession({ refresh_token: refresh })
      if (data.session) {
        await save(data.session)
        uid = data.user!.id
      }
    }
  }
  return { uid, guest }
}
const pass = z.string().min(10).max(128)
function hashed(password: string, salt = randomToken()) {
  return salt + ':' + scryptSync(password, salt, 32).toString('hex')
}
async function signDemo(uid: string) {
  const token = randomToken()
  await db`insert into uc.sessions values(${digest(token)},${uid},now()+interval '30 days')`
  await setCookie('access', token)
}
export async function auth(action: string, b: Input, uid: string | null) {
  const jar = await cookies()
  if (action === 'logout') {
    const access = jar.get('uc_access')?.value
    if (access && demo()) await db`delete from uc.sessions where digest=${digest(access)}`
    else if (access) await client(true).auth.admin.signOut(access, 'local')
    for (const c of ['access', 'refresh', 'guest']) await setCookie(c, '', 0)
    return {}
  }
  if (action === 'profile') {
    check(uid)
    const phone = normalizePhone(string.parse(b.phone)),
      name = string.max(80).parse(b.name),
      preference = z.enum(['Phone', 'Facebook']).parse(b.preference)
    invalid(phone, 'Check the mobile number.')
    await db`insert into uc.customers(id,name,phone,preference) values(${uid},${name},${phone},${preference}) on conflict(id) do update set name=excluded.name,phone=excluded.phone,preference=excluded.preference,updated_at=clock_timestamp()`
    return {}
  }
  if (action === 'recover') {
    if (demo()) {
      const [ticket] =
        await db`delete from uc.demo_recovery where digest=${digest(string.parse(b.hash))} and expires>clock_timestamp() returning user_id`
      check(ticket, 'This recovery link has expired. Request another.')
      await db`delete from uc.sessions where user_id=${ticket.user_id}`
      await signDemo(ticket.user_id)
      return {}
    }
    const token_hash = string.parse(b.hash),
      type = z.enum(['invite', 'recovery', 'signup', 'email']).parse(b.type)
    const { data } = await client().auth.verifyOtp({ type, token_hash })
    check(data.session, 'This email link expired. Request a new one.')
    await save(data.session)
    return {}
  }
  if (action === 'password') {
    check(uid)
    const password = pass.parse(b.password)
    if (demo()) await db`update uc.demo_users set password_hash=${hashed(password)} where id=${uid}`
    else {
      const s = client()
      const { error } = await s.auth.setSession({
        access_token: jar.get('uc_access')!.value,
        refresh_token: jar.get('uc_refresh')!.value,
      })
      check(!error, 'Please sign in again.')
      const result = await s.auth.updateUser({ password })
      invalid(!result.error, 'Could not update the password. Try a new recovery link.')
    }
    return {}
  }
  const email = z.email().max(254).parse(b.email).toLowerCase()
  if (action === 'invite') {
    const name = string.max(80).parse(b.name)
    return transaction(async (t) => {
      await ownerOnly(t, uid)
      let id: string,
        link = ''
      if (demo()) {
        const pwd = randomToken().slice(0, 18)
        const [d] =
          await t`insert into demo_users(email,password_hash) values(${email},${hashed(pwd)}) returning id`
        id = d.id
        link = 'Local sign-in password: ' + pwd
      } else {
        const { data, error } = await client(true).auth.admin.generateLink({ type: 'invite', email })
        invalid(!error && data.user, 'Invitation failed. Check that this address is new.')
        id = data.user!.id
        link = process.env.APP_ORIGIN + '/staff/login#type=invite&hash=' + data.properties!.hashed_token
      }
      await t`insert into staff(id,name,barber) values(${id},${name},false)`
      await audit(t, uid, 'Staff invited', null, name)
      return { link }
    })
  }
  if (action === 'reset') {
    if (demo()) {
      const [user] = await db`select id from uc.demo_users where email=${email}`
      if (user) {
        const token = randomToken()
        await db`delete from uc.demo_recovery where user_id=${user.id} or expires<=now()`
        await db`insert into uc.demo_recovery values(${digest(token)},${user.id},now()+interval '15 minutes')`
        const outbox = process.env.DEMO_OUTBOX || '.local/inbox'
        await mkdir(outbox, { recursive: true, mode: 0o700 })
        const link =
          process.env.APP_ORIGIN +
          (b.staff ? '/staff/login' : '/account') +
          '#type=recovery&hash=' +
          token
        await writeFile(outbox + '/recovery.txt', link, { mode: 0o600 })
      }
      return {
        message:
          'For a matching local account, the recovery link is in the private demo inbox. No email was sent.',
      }
    }
    const { error } = await client().auth.resetPasswordForEmail(email, {
      redirectTo: process.env.APP_ORIGIN + (b.staff ? '/staff/login' : '/account'),
    })
    invalid(!error, 'Recovery is unavailable. Try again later.')
    return { message: 'If this account exists, check your email for a recovery link.' }
  }
  const password = pass.parse(b.password)
  if (demo()) {
    let [user] = await db`select * from uc.demo_users where email=${email}`
    if (action === 'signup') {
      invalid(!user, 'Use sign in for an existing account.')
      ;[user] =
        await db`insert into uc.demo_users(email,password_hash) values(${email},${hashed(password)}) returning *`
    }
    const hash = user?.password_hash || hashed('unavailable')
    check(
      user && timingSafeEqual(Buffer.from(hash), Buffer.from(hashed(password, hash.split(':')[0]))),
      'Check your email and password.',
      401,
    )
    if (b.staff)
      await transaction(async (t) =>
        check(
          (await plan(t)).team.some((m) => m.id === user.id && m.active),
          'Staff invitation required.',
        ),
      )
    await signDemo(user.id)
  } else {
    const s = client()
    const { data, error } =
      action === 'signup'
        ? await s.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: process.env.APP_ORIGIN + '/account' },
          })
        : await s.auth.signInWithPassword({ email, password })
    check(!error, 'Check your credentials and email confirmation.', 401)
    if (!data.session) return { message: 'Check your email to confirm your account.' }
    const setup =
      b.staff &&
      (await transaction(async (t) => {
        const p = await plan(t)
        const member = p.team.find((m) => m.id === data.user!.id && m.active)
        check(member, 'Staff invitation required.')
        return member.owner && !p.shop.demo && !p.shop.reservations && p.shop.revision === 0
      }))
    await save(data.session)
    if (setup) return { setup: true }
  }
  return {}
}
export async function asset(action: string, b: Input, who: Awaited<ReturnType<typeof identity>>) {
  const { uid } = who
  if (action === 'qr') {
    const path = await transaction(async (t) => {
      const p = await plan(t),
        v = await one(t, b.id)
      check(
        canManage(v, who, p.now) &&
          v.state === 'hold' &&
          Date.parse(v.hold_until) > p.now &&
          live() &&
          !p.shop.demo &&
          v.qr,
      )
      return v.qr
    })
    const { data } = await client(true).storage.from('merchant-private').download(path)
    check(data, 'Recipient image unavailable.', 503)
    return { image: 'data:image/png;base64,' + Buffer.from(await data.arrayBuffer()).toString('base64') }
  }
  check(live() && uid, 'Merchant uploads are only available in live mode.')
  await transaction(async (t) => {
    check(role(await plan(t), uid) === 'owner')
  })
  const s = client(),
    { data } = await s.auth.getUser((await cookies()).get('uc_access')!.value)
  check(data.user?.id === uid && data.user.email)
  const login = await s.auth.signInWithPassword({
    email: data.user.email,
    password: pass.parse(b.password),
  })
  check(login.data.user?.id === uid, 'Reauthentication failed.')
  const merchant = string.max(100).parse(b.merchant),
    account = string.max(100).parse(b.account).toLowerCase().replace(/\s/g, '')
  invalid(b.approved === true && account, 'Review and approve the recipient before saving.')
  const encoded = z
    .string()
    .max(2850000)
    .regex(/^data:image\/(png|jpeg);base64,/)
    .parse(b.image)
  const bytes = Buffer.from(encoded.split(',')[1], 'base64')
  invalid(bytes.length <= 2097152, 'Maximum QR file size is 2 MB.')
  const image = sharp(bytes, { limitInputPixels: 16000000 }),
    meta = await image.metadata()
  invalid(['png', 'jpeg'].includes(meta.format), 'Use PNG or JPEG.')
  const file = await image.png().toBuffer(),
    path = randomToken() + '.png'
  invalid(file.length <= 2097152, 'Choose a smaller image.')
  const { error } = await client(true)
    .storage.from('merchant-private')
    .upload(path, file, { contentType: 'image/png' })
  check(!error, 'Storage upload failed.', 503)
  await transaction(async (t) => {
    const p = await ownerOnly(t, uid)
    check(
      !p.busy.some((v) => ['hold', 'review'].includes(v.state)),
      'Wait until current checkouts and reviews finish.',
      409,
    )
    await t`update shop set revision=revision+1,merchant=${merchant},merchant_account=${account},qr=${path},approved=false,deposits=false`
    await audit(t, uid, 'Merchant replaced. Deposits paused.', null, merchant)
  })
  return {}
}
export async function throttle(ip: string, action: string) {
  const sensitive = [
    'login',
    'signup',
    'reset',
    'exchange',
    'upload',
    'shop-image',
    'recover',
    'claim',
    'book',
  ].includes(action)
  // The atomic upsert serializes only requests for this rate key.
  await rate(db, ip + ':' + (sensitive ? action : 'general'), sensitive ? 30 : 600, 300)
}
