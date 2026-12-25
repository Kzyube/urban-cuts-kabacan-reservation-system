'use client'
import { createContext, useContext } from 'react'
import { defaults } from '@/lib/business'
const BusinessContext = createContext(defaults)
export const useBusiness = () => useContext(BusinessContext)

export function BusinessProvider({
  value,
  children,
}: {
  value: typeof defaults
  children: React.ReactNode
}) {
  return <BusinessContext.Provider value={value}>{children}</BusinessContext.Provider>
}
