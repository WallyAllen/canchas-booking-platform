import type { Database } from '@/types/database'

export type ScheduleSlot = Database['public']['Functions']['get_schedule_slots']['Returns'][number]

export function futureSlot(slot: ScheduleSlot) {
  return new Date(`${slot.slot_date}T${slot.start_time}-03:00`).getTime() > Date.now()
}

export function clockRange(start: string, end: string) {
  const from = start.slice(0, 5)
  const to = end.slice(0, 5)
  return `${from}–${to}${to < from ? ' (+1 día)' : ''}`
}
