import Link from 'next/link'
import { changeFixedTurn, createFixedTurn } from '@/app/dashboard/schedule/fixed-turn-actions'
import { formatPrice } from '@/lib/utils/currency'
import { formatBookingDate, hoursUntilBooking, todayArgentina } from '@/lib/utils/dates'
import type { Database } from '@/types/database'
import { ScheduleForm } from './schedule-form'

type FixedTurn = Database['public']['Tables']['fixed_court_turns']['Row']

export function FixedTurns({
  courts,
  turns,
  date,
}: {
  courts: { id: string; name: string; is_active: boolean }[]
  turns: FixedTurn[]
  date: string
}) {
  const today = todayArgentina()
  const activeCourts = courts.filter((court) => court.is_active)
  const activeTurns = turns.filter((turn) => !turn.cancelled_at && (!turn.ends_on || turn.ends_on >= today))
  const field = 'w-full rounded border bg-background p-2'

  return (
    <section aria-labelledby="fixed-turns-title" className="space-y-4 rounded-xl border bg-card p-4">
      <h2 id="fixed-turns-title" className="text-lg font-semibold">Turnos fijos</h2>
      {activeCourts.length > 0 && (
        <details>
          <summary className="cursor-pointer py-2 font-medium">Crear turno fijo</summary>
          <ScheduleForm action={createFixedTurn} label="Guardar turno fijo">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label>
                Cancha
                <select name="court" className={field} required>
                  {activeCourts.map((court) => <option key={court.id} value={court.id}>{court.name}</option>)}
                </select>
              </label>
              <label>
                Cliente o equipo
                <input name="client" className={field} maxLength={120} required />
              </label>
              <label>
                Precio por turno (ARS)
                <input name="price" type="number" min="0" max="99999999.99" step="0.01" className={field} required />
              </label>
              <label>
                Primera fecha
                <input name="start" type="date" min={today} defaultValue={date < today ? today : date} className={field} required />
              </label>
              <label>
                Hora de inicio
                <input name="time" type="time" className={field} required />
              </label>
              <label>
                Fecha de fin (opcional)
                <input name="end" type="date" min={today} className={field} />
              </label>
            </div>
            <p className="text-sm text-muted-foreground">Se repite cada semana el día de la primera fecha.</p>
          </ScheduleForm>
        </details>
      )}
      {activeTurns.length > 0 && (
        <details>
          <summary className="cursor-pointer py-2 font-medium">Administrar turnos fijos ({activeTurns.length})</summary>
          <ul className="space-y-2">
            {activeTurns.map((turn) => (
              <li key={turn.id} className="rounded border p-3">
                <p className="font-medium">{turn.client_name} · {courts.find((court) => court.id === turn.court_id)?.name}</p>
                <p className="text-sm">
                  {turn.start_time.slice(0, 5)} · {turn.duration_minutes} min · {formatPrice(turn.price)} por turno
                </p>
                <p className="text-sm">
                  Desde {formatBookingDate(turn.starts_on)} ·{' '}
                  {turn.ends_on ? `Hasta ${formatBookingDate(turn.ends_on)}` : 'Sin fecha de fin'}
                </p>
                <details className="mt-2">
                  <summary className="cursor-pointer py-2 text-sm font-medium">Dar de baja el turno de {turn.client_name}</summary>
                  <p className="mb-2 text-sm">Se liberarán todas las fechas futuras de esta serie.</p>
                  <ScheduleForm action={changeFixedTurn} label="Confirmar baja">
                    <input type="hidden" name="turn" value={turn.id} />
                  </ScheduleForm>
                </details>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}

export function FixedTurnOccurrence({ turn, date, cashHref }: { turn: FixedTurn; date: string; cashHref?: string }) {
  const upcoming = !turn.cancelled_at && hoursUntilBooking(date, turn.start_time) > 0
  return (
    <div className="rounded border-l-2 border-primary bg-muted/40 px-2 py-1 text-xs">
      <p>
        <strong>{turn.start_time.slice(0, 5)}</strong> · {turn.duration_minutes} min · {turn.client_name} · Fijo
      </p>
      {cashHref && <Link className="inline-block py-1 text-primary underline" href={cashHref}>Ver saldo en caja</Link>}
      {upcoming && (
        <ScheduleForm action={changeFixedTurn} label="Saltear esta fecha">
          <input type="hidden" name="turn" value={turn.id} />
          <input type="hidden" name="skip" value={date} />
        </ScheduleForm>
      )}
    </div>
  )
}
