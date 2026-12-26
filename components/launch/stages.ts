import { Launch } from './launch'
import { Preview } from './preview'
import { Policies } from './policies'
import { Payments } from './payments'
import { Staffing } from './team'
import { Menu } from './services'
import { Week } from './hours'
import { Region } from './region'
import { Contact } from './location'
import { Appearance } from './appearance'
import { Photos } from './photos'
import { ShopIntro } from './profile'
import { OwnerIdentity } from './identity'
import { Health } from './health'
import type { ComponentType } from 'react'
import type { Dashboard } from '@/lib/model'
import { Welcome } from './welcome'

export type StageProps = {
  proof: string
  record: (value: string) => void
  d: Dashboard
  next: () => void
  move: (index: number) => void
  refresh: () => Promise<void>
}
export const stages: { title: string; View: ComponentType<StageProps> }[] = [
  { title: 'Welcome', View: Welcome },
  { title: 'Installation check', View: Health },
  { title: 'Your owner account', View: OwnerIdentity },
  { title: 'Your shop', View: ShopIntro },
  { title: 'Logo and cover photo', View: Photos },
  { title: 'Colors and homepage', View: Appearance },
  { title: 'Location and contact', View: Contact },
  { title: 'Language and region', View: Region },
  { title: 'Opening hours', View: Week },
  { title: 'Services and prices', View: Menu },
  { title: 'Barbers and chairs', View: Staffing },
  { title: 'How customers pay', View: Payments },
  { title: 'Booking and cancellation', View: Policies },
  { title: 'Preview and practice', View: Preview },
  { title: 'Ready to open?', View: Launch },
]
