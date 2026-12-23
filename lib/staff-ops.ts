import { minute } from './model'

export function lateMinutes(starts: string, attendance: string, now: number) {
  if (attendance !== 'scheduled') return 0
  const elapsed = Math.floor((now - Date.parse(starts)) / minute)
  return Number.isFinite(elapsed) && elapsed >= 5 ? elapsed : 0
}
