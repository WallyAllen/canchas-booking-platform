'use client'

import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { updateFrontDesk } from '@/app/dashboard/mostrador/actions'
import { createClient } from '@/lib/supabase/client'
import { isIsoDate } from '@/lib/utils/dates'
import { ScheduleForm } from '@/components/dashboard/schedule/schedule-form'
import { Button } from '@/components/ui/button'
import type { Database } from '@/types/database'
import { OPERATION_FIELD } from './operation-filters'

type Slot = Database['public']['Functions']['front_desk_slots']['Returns'][number]
type Availability = { day: string; slots: Slot[] } | { day: string; error: true }

export function FrontDeskAgenda({ venue, today, lastDay, initialDay, initialSlots }: {
  venue: string
  today: string
  lastDay: string
  initialDay: string
  initialSlots: Slot[]
}) {
  const date = useSearchParams().get('date') ?? undefined
  const day = isIsoDate(date) && date >= today && date <= lastDay ? date : today
  const [availability, setAvailability] = useState<Availability>()
  const [revision, setRevision] = useState(0)
  const result = day === initialDay ? { day, slots: initialSlots } :
    availability?.day === day ? availability : undefined

  useEffect(() => {
    if (day === initialDay) return
    const controller = new AbortController()
    void (async () => {
      try {
        const { data, error } = await createClient().rpc('front_desk_slots', {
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

  return (
    <>
      <form className="flex flex-wrap items-end gap-3" onSubmit={event => {
        event.preventDefault()
        const value = new FormData(event.currentTarget).get('date')
        if (typeof value !== 'string' || !isIsoDate(value) || value < today || value > lastDay || value === day) return
        setAvailability(undefined)
        const url = new URL(window.location.href)
        url.searchParams.set('date', value)
        window.history.pushState(null, '', url)
      }}>
        <label className="grid gap-1 text-sm">
          Fecha del turno
          <input key={day} name="date" type="date" min={today} max={lastDay} defaultValue={day}
            className={OPERATION_FIELD} required />
        </label>
        <Button type="submit" variant="outline">Ver</Button>
      </form>
      {!result && <p role="status">Buscando turnos…</p>}
      {result && 'error' in result && <div className="space-y-2">
        <p role="status">No se pudo consultar la disponibilidad.</p>
        <Button type="button" variant="outline" onClick={reloadAvailability}>Volver a intentar</Button>
      </div>}
      {result && 'slots' in result && <BookingForm key={day} venue={venue} day={day} slots={result.slots}
        onSaved={day === initialDay ? undefined : reloadAvailability} />}
    </>
  )
}

function BookingForm({ venue, day, slots, onSaved }: {
  venue: string
  day: string
  slots: Slot[]
  onSaved?: () => void
}) {
  if (!slots.length) return <p role="status">No hay turnos disponibles para la fecha elegida.</p>
  return (
    <ScheduleForm action={async data => {
      const result = await updateFrontDesk(data)
      if (!result.error) onSaved?.()
      return result
    }} label="Guardar turno" resetOnSuccess>
      <input type="hidden" name="venue" value={venue} />
      <input type="hidden" name="operation" value="book" />
      <input type="hidden" name="day" value={day} />
      <label className="grid gap-1 text-sm">Horario y cancha
        <select className={OPERATION_FIELD} name="slot" defaultValue="" required>
          <option value="">Elegí un turno</option>
          {slots.map(slot => {
            const key = `${slot.court_id}|${slot.start_time}`
            return <option key={key} value={key}>
              {slot.start_time.slice(0, 5)} a {slot.end_time.slice(0, 5)} · {slot.court_name}
            </option>
          })}
        </select>
      </label>
      <label className="grid gap-1 text-sm">Nombre del cliente
        <input className={OPERATION_FIELD} name="customer" maxLength={100} required />
      </label>
      <label className="grid gap-1 text-sm">Precio del turno (ARS)
        <input className={OPERATION_FIELD} name="price" type="number" min="0" max="99999999.99" step="0.01" required />
      </label>
    </ScheduleForm>
  )
}
