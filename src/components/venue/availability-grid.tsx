'use client'
import { useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { clockRange, futureSlot } from '@/lib/booking/schedule'
import { addDays, formatBookingDate, todayArgentina } from '@/lib/utils/dates'
import { Button } from '@/components/ui/button'
import { useScheduleSlots } from '@/hooks/useScheduleSlots'
import type { CourtItem } from './court-list'

export function AvailabilityGrid({ venueId, courts }: { venueId: string; courts: CourtItem[] }) {
  const [date, setDate] = useState(todayArgentina)
  const { slots, loading, error } = useScheduleSlots(venueId, date)
  const priced = slots.filter((s) => s.priced)
  return (
    <section id="availability-grid" aria-label="Disponibilidad" className="scroll-mt-24 space-y-4">
      <h3 className="text-xl font-bold">Disponibilidad</h3>
      <div className="flex items-center justify-between gap-2 rounded-lg bg-muted p-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Día anterior"
          disabled={date <= todayArgentina()}
          onClick={() => setDate(addDays(date, -1))}
        >
          <ChevronLeft />
        </Button>
        <span className="text-center text-sm font-medium">{formatBookingDate(date)}</span>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Día siguiente"
          onClick={() => setDate(addDays(date, 1))}
        >
          <ChevronRight />
        </Button>
      </div>
      <div aria-live="polite">
        {loading
          ? 'Cargando turnos…'
          : error
            ? 'No se pudo consultar la disponibilidad.'
            : !priced.length
              ? 'Sin turnos para este día.'
              : courts.map((court) => {
                  const times = priced.filter((s) => s.court_id === court.id)
                  if (!times.length) return null
                  return (
                    <div key={court.id} className="mb-4 rounded-xl border p-4">
                      <h4 className="mb-3 font-semibold">
                        {court.name} · {court.slot_duration_minutes} min
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {times.map((s) => {
                          const range = clockRange(s.start_time, s.end_time)
                          const past = !futureSlot(s)
                          return s.available && !past ? (
                            <Link
                              key={s.start_time}
                              className="rounded-md border border-primary/50 px-3 py-2 text-sm text-primary hover:bg-primary/10"
                              aria-label={`Reservar ${court.name} de ${range}`}
                              href={`/booking/${court.id}?date=${date}&time=${s.start_time}`}
                            >
                              {range}
                            </Link>
                          ) : (
                            <span
                              key={s.start_time}
                              className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground"
                            >
                              {range} · {past ? 'Pasado' : 'Ocupado'}
                            </span>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
      </div>
    </section>
  )
}
