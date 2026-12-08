import { randomUUID } from 'node:crypto'
import { closeCash, writeCash } from '@/app/dashboard/caja/actions'
import { CASH_METHOD_KEYS, CASH_METHODS, type CashMethod } from '@/lib/booking/dailyOperations'
import { formatPrice } from '@/lib/utils/currency'
import { ScheduleForm } from '@/components/dashboard/schedule/schedule-form'
import { OPERATION_FIELD } from './operation-filters'

export function CashForm({ venue, today, kind, label, booking, fixed, occurrence, reverses }: {
  venue: string
  today: string
  kind: 'balance' | 'debt' | 'expense' | 'reversal' | 'refund'
  label: string
  booking?: string | null
  fixed?: string | null
  occurrence?: string
  reverses?: string
}) {
  return (
    <ScheduleForm action={writeCash} label={label} resetOnSuccess={kind === 'expense'}>
      <input type="hidden" name="venue" value={venue} />
      <input type="hidden" name="day" value={today} />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="request" value={randomUUID()} />
      {booking && <input type="hidden" name="booking" value={booking} />}
      {fixed && <input type="hidden" name="fixed" value={fixed} />}
      {occurrence && <input type="hidden" name="occurrence" value={occurrence} />}
      {reverses && <input type="hidden" name="reverses" value={reverses} />}
      {(kind === 'balance' || kind === 'expense') && (
        <label className="grid gap-1 text-sm">Medio de pago
          <select className={OPERATION_FIELD} name="method" required defaultValue="">
            <option value="">Elegir medio</option>
            {CASH_METHOD_KEYS.map((key) => <option key={key} value={key}>{CASH_METHODS[key]}</option>)}
          </select>
        </label>
      )}
      {kind === 'expense' && (
        <>
          <label className="grid gap-1 text-sm">Concepto
            <input className={OPERATION_FIELD} name="description" maxLength={160} required />
          </label>
          <label className="grid gap-1 text-sm">Importe en pesos
            <input className={OPERATION_FIELD} type="number" name="amount" min="0.01" step="0.01" required />
          </label>
        </>
      )}
    </ScheduleForm>
  )
}

export function CloseCashForm({ venue, day, expected }: {
  venue: string
  day: string
  expected: Record<CashMethod, number>
}) {
  return (
    <ScheduleForm action={closeCash} label="Confirmar cierre">
      <input type="hidden" name="venue" value={venue} />
      <input type="hidden" name="day" value={day} />
      <div className="grid gap-3 sm:grid-cols-2">
        {CASH_METHOD_KEYS.map((key) => (
          <label key={key} className="grid gap-1 text-sm">
            {CASH_METHODS[key]} contado · sistema {formatPrice(expected[key])}
            <input className={OPERATION_FIELD} name={key} type="number" step="0.01" required />
          </label>
        ))}
      </div>
    </ScheduleForm>
  )
}
