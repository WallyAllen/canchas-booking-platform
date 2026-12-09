'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { useSearchParams } from 'next/navigation'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { addDays, formatBookingDate, isIsoDate } from '@/lib/utils/dates'
import { Button } from '@/components/ui/button'
import { FrontDeskGrid, type AgendaSlot } from './front-desk-grid'
import { OPERATION_FIELD } from './operation-filters'

type Availability = { day: string; slots: AgendaSlot[] } | { day: string; error: true }

// Revalidation can remount the agenda after a confirmed write.
let feedback: { venue: string; day: string; message: string } | undefined
const feedbackListeners = new Set<() => void>()

function subscribeToFeedback(listener: () => void) {
  feedbackListeners.add(listener)
  return () => { feedbackListeners.delete(listener) }
}

function publishFeedback(value: typeof feedback) {
  feedback = value
  feedbackListeners.forEach(listener => listener())
}

export function FrontDeskAgenda({ venue, today, lastDay, initialDay, initialSlots, isOwner }: {
  venue: string
  today: string
  lastDay: string
  initialDay: string
  initialSlots: AgendaSlot[]
  isOwner: boolean
}) {
  const date = useSearchParams().get('date') ?? undefined
  const day = isIsoDate(date) && date >= today && date <= lastDay ? date : today
  const [availability, setAvailability] = useState<Availability>()
  const [revision, setRevision] = useState(0)
  const message = useSyncExternalStore(subscribeToFeedback,
    () => feedback?.venue === venue && feedback.day === day ? feedback.message : '', () => '')
  const result = day === initialDay ? { day, slots: initialSlots } :
    availability?.day === day ? availability : undefined

  useEffect(() => {
    if (day === initialDay) return
    const controller = new AbortController()
    void (async () => {
      try {
        const { data, error } = await createClient().rpc('front_desk_agenda', {
          p_venue: venue, p_day: day,
        }).abortSignal(controller.signal)
        if (error) throw error
        if (!controller.signal.aborted) setAvailability({ day, slots: data })
      } catch (error) {
        if (controller.signal.aborted) return
        console.error('Disponibilidad del mostrador', error)
        setAvailability({ day, error: true })
      }
    })()
    return () => controller.abort()
  }, [venue, day, initialDay, revision])

  function reloadAvailability() {
    setAvailability(undefined)
    setRevision(value => value + 1)
  }

  function changeDate(value: string) {
    if (!isIsoDate(value) || value < today || value > lastDay || value === day) return
    setAvailability(undefined)
    publishFeedback(undefined)
    const url = new URL(window.location.href)
    url.searchParams.set('date', value)
    window.history.pushState(null, '', url)
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 p-2">
        <time dateTime={day} className="px-2 text-sm font-semibold capitalize">{formatBookingDate(day)}</time>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button type="button" variant="outline" className="size-10" aria-label="Día anterior"
            disabled={day === today} onClick={() => changeDate(addDays(day, -1))}><ChevronLeft /></Button>
          <input aria-label="Fecha de la agenda" type="date" min={today} max={lastDay} value={day}
            onChange={event => changeDate(event.currentTarget.value)} className={`${OPERATION_FIELD} h-10`} />
          <Button type="button" variant="outline" className="size-10" aria-label="Día siguiente"
            disabled={day === lastDay} onClick={() => changeDate(addDays(day, 1))}><ChevronRight /></Button>
          <Button type="button" variant="ghost" className="h-10" disabled={day === today} onClick={() => changeDate(today)}>Hoy</Button>
        </div>
      </div>
      <p role="status" className={message ? 'text-sm font-medium text-primary' : 'sr-only'}>{message}</p>
      {!result && <p role="status">Buscando turnos…</p>}
      {result && 'error' in result && <div className="space-y-2">
        <p role="status">No se pudo consultar la disponibilidad.</p>
        <Button type="button" variant="outline" onClick={reloadAvailability}>Volver a intentar</Button>
      </div>}
      {result && 'slots' in result && <FrontDeskGrid key={day} venue={venue} day={day} today={today}
        slots={result.slots} isOwner={isOwner} onSaved={confirmation => {
          publishFeedback({ venue, day, message: confirmation })
          if (day !== initialDay) reloadAvailability()
        }} />}
    </>
  )
}
