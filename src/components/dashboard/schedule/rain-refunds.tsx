import { closeRainRefund } from '@/app/dashboard/schedule/settings-actions'
import { ScheduleForm } from './schedule-form'

interface RainBooking {
  id: string
  court_id: string
  booking_date: string
  start_time: string
  deposit_amount: number | null
  payment_status: string
}
export function RainRefunds({
  bookings,
  courts,
}: {
  bookings: RainBooking[]
  courts: { id: string; name: string }[]
}) {
  if (!bookings.length) return null
  return (
    <section className="space-y-3 rounded-xl border bg-card p-4">
      <h2 className="font-semibold">Señas por devolver por lluvia</h2>
      {bookings.map((b) => (
        <div key={b.id} className="space-y-1">
          <p>
            {courts.find((c) => c.id === b.court_id)?.name} · {b.booking_date} · {b.start_time.slice(0, 5)} ·{' '}
            {b.deposit_amount === null
              ? 'Monto a verificar'
              : '$ ' + b.deposit_amount.toLocaleString('es-AR')}
          </p>
          <p className="text-sm text-muted-foreground">
            Reserva {b.id}
            {b.payment_status === 'awaiting_verification' ? ' · Comprobante por verificar' : ''}
          </p>
          <ScheduleForm action={closeRainRefund} label="Registrar devolución">
            <input type="hidden" name="booking" value={b.id} />
            <label className="flex items-center gap-2 text-sm">
              <input required type="checkbox" name="returned" />
              Confirmo que el jugador recibió la devolución.
            </label>
          </ScheduleForm>
        </div>
      ))}
    </section>
  )
}
