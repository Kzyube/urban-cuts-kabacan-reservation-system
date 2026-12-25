'use client'
import { createContext, useContext } from 'react'
import { defaults } from '@/lib/business'
export const BusinessContext = createContext(defaults)
export const useBusiness = () => useContext(BusinessContext)
