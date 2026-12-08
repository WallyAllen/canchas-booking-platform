'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { ScheduleSlot } from '@/lib/booking/schedule'

export function useScheduleSlots(venueId: string | null, date: string) {
  const key = venueId + '/' + date
  const [result, setResult] = useState<{ key: string; slots: ScheduleSlot[]; error: boolean }>()
  useEffect(() => {
    if (!venueId || !date) return
    let active = true
    async function load(id: string) {
      try {
        const { data, error } = await createClient().rpc('get_schedule_slots', {
          p_venue_id: id,
          p_date: date,
        })
        if (error) throw error
        if (active) setResult({ key, slots: data ?? [], error: false })
      } catch (error) {
        console.error('No se pudo leer la grilla', error)
        if (active) setResult({ key, slots: [], error: true })
      }
    }
    void load(venueId)
    return () => {
      active = false
    }
  }, [venueId, date, key])
  const current = result?.key === key ? result : undefined
  return {
    slots: current?.slots ?? [],
    loading: !!venueId && !!date && !current,
    error: current?.error ?? false,
  }
}
