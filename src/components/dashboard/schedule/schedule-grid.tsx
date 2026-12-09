import { complexHref } from '@/lib/dashboard/venue-paths'
import Link from 'next/link'
import { formatBookingDate } from '@/lib/utils/dates'
import { clockRange, type ScheduleSlot } from '@/lib/booking/schedule'
import { bookingStatusLabel } from '@/lib/booking/statusLabels'
import { dayOfWeekFromIsoDate } from '@/lib/utils/scheduleHours'
import type { Database } from '@/types/database'
import { FixedTurnOccurrence } from './fixed-turns'
import { FreeSlotButton } from './manual-booking-modal'

type FixedTurn = Database['public']['Tables']['fixed_court_turns']['Row']

interface Court {
  id: string
  name: string
  slot_duration_minutes: number
}
interface GridBooking {
  id: string
  court_id: string
  booking_date: string
  start_time: string
  end_time: string
  status: string | null
  payment_status: string | null
  name: string
}

function CourtDay({
  date,
  today,
  venueId,
  court,
  slots,
  bookings,
  fixedTurns,
}: {
  date: string
  today: string
  venueId: string
  court: Court
  slots: ScheduleSlot[]
  bookings: GridBooking[]
  fixedTurns: FixedTurn[]
}) {
  if (!slots.length && !bookings.length && !fixedTurns.length) {
    return <p className="text-sm text-muted-foreground">Cerrado</p>
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1">
        {slots.map((s) =>
          s.available ? (
            <FreeSlotButton
              key={s.start_time}
              courtId={court.id}
              courtName={court.name}
              date={date}
              time={s.start_time}
              end={s.end_time}
            />
          ) : (
            <span key={s.start_time} className="rounded bg-muted px-2 py-1.5 text-xs text-muted-foreground">
              {clockRange(s.start_time, s.end_time)} · Ocupado
            </span>
          ),
        )}
      </div>
      {bookings.map((b) => (
        <div key={b.id} className="rounded border-l-2 border-primary bg-muted/40 px-2 py-1 text-xs">
          <p><strong>{clockRange(b.start_time, b.end_time)}</strong> {b.name} · {bookingStatusLabel(b.status)}</p>
          {date <= today && ['confirmed', 'completed', 'no_show'].some((status) => status === b.status) && (
            <Link className="inline-block py-1 text-primary underline" href={`${complexHref(venueId, 'caja')}?date=${date}&turn=${b.id}#${b.id}`}>Ver saldo en caja</Link>
          )}
        </div>
      ))}
      {fixedTurns.map((turn) => <FixedTurnOccurrence key={turn.id} turn={turn} date={date}
        cashHref={date <= today ? `${complexHref(venueId, 'caja')}?date=${date}&turn=${turn.id}#${turn.id}` : undefined} />)}
    </div>
  )
}
export function ScheduleGrid({
  dates,
  today,
  venueId,
  courts,
  slots,
  bookings,
  fixedTurns,
}: {
  dates: string[]
  today: string
  venueId: string
  courts: Court[]
  slots: ScheduleSlot[]
  bookings: GridBooking[]
  fixedTurns: FixedTurn[]
}) {
  if (!courts.length) return <p>Agregá una cancha para ver el calendario.</p>
  return (
    <div className="max-w-full overflow-x-auto rounded-xl border bg-card">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">Turnos por cancha y fecha</caption>
        <thead className="bg-muted">
          <tr>
            <th scope="col" className="sticky left-0 z-10 bg-muted p-3">
              Cancha
            </th>
            {dates.map((date) => (
              <th scope="col" key={date} className="min-w-40 border-l p-3 text-sm capitalize">
                <time dateTime={date}>{formatBookingDate(date).replace(/ de \d{4}$/, '')}</time>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {courts.map((c) => (
            <tr key={c.id} className="border-t align-top">
              <th scope="row" className="sticky left-0 z-10 max-w-32 bg-card p-3 text-sm">
                {c.name}
                <span className="block font-normal text-muted-foreground">{c.slot_duration_minutes} min</span>
              </th>
              {dates.map((date) => (
                <td key={date} className="border-l p-2">
                  <CourtDay
                    date={date}
                    today={today}
                    venueId={venueId}
                    court={c}
                    slots={slots.filter((s) => s.slot_date === date && s.court_id === c.id)}
                    bookings={bookings.filter((b) => b.booking_date === date && b.court_id === c.id)}
                    fixedTurns={fixedTurns.filter((turn) =>
                      turn.court_id === c.id &&
                      date >= turn.starts_on &&
                      (!turn.ends_on || date <= turn.ends_on) &&
                      dayOfWeekFromIsoDate(date) === dayOfWeekFromIsoDate(turn.starts_on) &&
                      !turn.skipped_on.includes(date)
                    )}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
