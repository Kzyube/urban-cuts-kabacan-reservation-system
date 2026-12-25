import { cache } from 'react'
import { db } from './db'
import { profile } from './business'

export const readBusiness = cache(async () => {
  if (!process.env.DATABASE_URL) return profile()
  const [row] = await db`select profile from uc.shop where id=1`
  return profile(row?.profile)
})
