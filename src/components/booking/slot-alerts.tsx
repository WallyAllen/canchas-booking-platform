import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { formatBookingDate, hoursUntilBooking, todayArgentina } from '@/lib/utils/dates'
import { leaveSlotWaitlist } from '@/app/actions/slot-waitlist'
import { ScheduleForm } from '@/components/dashboard/schedule/schedule-form'
import { SlotAlertsRefresh } from './slot-alerts-refresh'

export async function SlotAlerts({ userId }: { userId: string }) {
  const db = await createClient()
  const { data, error } = await db.from('slot_waitlist')
    .select('id,court_id,slot_date,start_time,notified_at,courts(name,venues(name))')
    .eq('user_id', userId).gte('slot_date', todayArgentina()).order('slot_date').order('start_time')
  if (error) {
    console.error('Avisos de turnos', error.code)
  }
  const alerts = (data ?? []).filter((s) => hoursUntilBooking(s.slot_date, s.start_time) > 0)
  return (
    <section id="slot-alerts" aria-labelledby="slot-alerts-title" className="mb-8 scroll-mt-24 space-y-3 rounded-xl border bg-card p-4">
      <h2 id="slot-alerts-title" className="text-xl font-semibold">Avisos de turnos</h2>
      <SlotAlertsRefresh userId={userId} />
      {error ? <p role="alert" className="text-sm">No se pudieron cargar tus avisos.</p> :
        !alerts.length && <p className="text-sm text-muted-foreground">Podés pedir un aviso desde la disponibilidad de un complejo.</p>}
      <ul className="divide-y">
        {alerts.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <div>
              <p className="font-medium">{s.courts?.venues?.name ?? 'Complejo'} · {s.courts?.name ?? 'Cancha'}</p>
              <p>{formatBookingDate(s.slot_date)} · {s.start_time.slice(0, 5)}</p>
              {s.notified_at && s.courts ? (
                <Link className="inline-block py-1 text-primary underline"
                  href={`/booking/${s.court_id}?date=${s.slot_date}&time=${s.start_time}`}>El turno se liberó · comprobar disponibilidad</Link>
              ) : <p className="text-muted-foreground">{s.notified_at ? 'El complejo ya no está disponible' : 'Esperando que se libere'}</p>}
            </div>
            <ScheduleForm action={leaveSlotWaitlist} label="Quitar aviso">
              <input type="hidden" name="id" value={s.id} />
            </ScheduleForm>
          </li>
        ))}
      </ul>
    </section>
  )
}
