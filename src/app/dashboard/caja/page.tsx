import { CASH_METHOD_KEYS, CASH_METHODS, cashTotals, operationVenue } from '@/lib/booking/dailyOperations'
import { bookingStatusLabel } from '@/lib/booking/statusLabels'
import { formatPrice } from '@/lib/utils/currency'
import { isIsoDate, todayArgentina, TZ } from '@/lib/utils/dates'
import { CashForm, CloseCashForm } from '@/components/dashboard/operations/cash-forms'
import { OperationFilters, OPERATION_FIELD } from '@/components/dashboard/operations/operation-filters'
import type { Json } from '@/types/database'

const section = 'space-y-4 rounded-xl border bg-card p-4 sm:p-6'

function closingAmount(totals: Json, key: string) {
  const amount = totals && typeof totals === 'object' && !Array.isArray(totals) ? totals[key] : 0
  return typeof amount === 'number' ? amount : 0
}

export default async function CashPage({ searchParams }: {
  searchParams: { venue?: string; date?: string; turn?: string }
}) {
  const { db, venue, venues } = await operationVenue(searchParams.venue)
  const today = todayArgentina()
  const day = isIsoDate(searchParams.date) && searchParams.date <= today ? searchParams.date : today
  const [turns, entries, closing, currentClosing, refunds, account] = await Promise.all([
    db.rpc('cash_turns', { p_venue: venue.id, p_day: day }),
    db.from('venue_cash_entries').select('*').eq('venue_id', venue.id).eq('cash_date', day).order('created_at', { ascending: false }),
    db.from('venue_cash_closings').select('*').eq('venue_id', venue.id).eq('cash_date', day).maybeSingle(),
    db.from('venue_cash_closings').select('cash_date').eq('venue_id', venue.id).eq('cash_date', today).maybeSingle(),
    db.rpc('cash_pending_refunds', { p_venue: venue.id }),
    db.auth.getUser(),
  ])
  for (const result of [turns, entries, closing, currentClosing, refunds, account]) if (result.error) throw result.error
  const ledger = entries.data ?? []
  const ids = ledger.filter((e) => ['balance', 'expense', 'debt', 'refund', 'buffet_sale'].includes(e.kind)).map((e) => e.id)
  const reversals = ids.length
    ? await db.from('venue_cash_entries').select('reverses').eq('venue_id', venue.id).in('reverses', ids)
    : { data: [], error: null }
  if (reversals.error) throw reversals.error
  const reversed = new Set(reversals.data?.map((e) => e.reverses))
  const writable = !currentClosing.data
  const closed = closing.data
  const balances = cashTotals(ledger)
  const courts = new Map(venue.courts.map((c) => [c.id, c.name]))

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold">Caja</h1>
        <p className="text-muted-foreground">Registro de cobros, gastos y devoluciones del complejo.</p>
      </header>
      <OperationFilters venue={venue.id} venues={venues}>
        <label className="grid gap-1 text-sm">Fecha de caja
          <input name="date" type="date" max={today} defaultValue={day} className={OPERATION_FIELD} required />
        </label>
      </OperationFilters>
      <section className={section} aria-labelledby="cash-turns">
        <h2 id="cash-turns" className="text-xl font-semibold">Saldos de turnos</h2>
        {day !== today && writable && <p className="text-sm text-muted-foreground">Los cobros se registran en la caja de hoy.</p>}
        {!turns.data?.length && <p className="text-sm text-muted-foreground">Sin turnos confirmados, jugados o fijos.</p>}
        <ul className="divide-y">
          {turns.data?.map((turn) => {
            const id = turn.booking_id ?? turn.fixed_turn_id!
            const fields = { venue: venue.id, today, booking: turn.booking_id, fixed: turn.fixed_turn_id, occurrence: day }
            return (
              <li key={id} id={id} className={`space-y-2 py-3 ${id === searchParams.turn ? 'rounded bg-primary/10 px-3' : ''}`}>
                <p className="font-medium">{turn.start_time.slice(0, 5)} · {courts.get(turn.court_id)} · {turn.client_name}</p>
                <p className="text-sm">
                  {turn.status === 'fixed' ? 'Turno fijo' : bookingStatusLabel(turn.status)}
                  {' · '}{turn.balance > 0 ? `${turn.marked_debt ? 'Deuda' : 'Saldo'} ${formatPrice(turn.balance)}` : 'Saldo liquidado'}
                </p>
                {writable && turn.balance > 0 && (
                  <details className="space-y-3">
                    <summary className="cursor-pointer py-1 text-sm font-medium text-primary">Cobrar o registrar deuda</summary>
                    <CashForm {...fields} kind="balance" label={`Registrar cobro de ${formatPrice(turn.balance)}`} />
                    {!turn.marked_debt && <CashForm {...fields} kind="debt" label="Marcar adeudado" />}
                  </details>
                )}
              </li>
            )
          })}
        </ul>
      </section>
      <section className={section} aria-labelledby="cash-ledger">
        <h2 id="cash-ledger" className="text-xl font-semibold">Movimientos</h2>
        {!ledger.length && <p className="text-sm text-muted-foreground">Sin movimientos para este día.</p>}
        <ul className="divide-y">
          {ledger.map((e) => (
            <li key={e.id} className="space-y-2 py-3 text-sm">
              <p>{e.description} · {formatPrice(e.amount)}{e.method && ` · ${CASH_METHODS[e.method as keyof typeof CASH_METHODS]}`}</p>
              {reversed.has(e.id) ? <p className="text-muted-foreground">Anulado</p> :
                writable && ids.includes(e.id) && (
                  <details>
                    <summary className="cursor-pointer py-1">Anular movimiento</summary>
                    <CashForm venue={venue.id} today={today} kind="reversal" reverses={e.id} label="Confirmar anulación en caja de hoy" />
                  </details>
                )}
            </li>
          ))}
        </ul>
        {writable && day === today && (
          <details className="space-y-3">
            <summary className="cursor-pointer font-medium">Registrar gasto</summary>
            <CashForm venue={venue.id} today={today} kind="expense" label="Guardar gasto" />
          </details>
        )}
      </section>
      {!!refunds.data?.length && (
        <section className={section} aria-labelledby="cash-refunds">
          <h2 id="cash-refunds" className="text-xl font-semibold">Devoluciones a verificar</h2>
          <p className="text-sm text-muted-foreground">Registrá el reintegro después de comprobarlo en el medio de pago.</p>
          {refunds.data.map((r) => (
            <div key={r.booking_id} className="space-y-2 border-b pb-3 text-sm">
              <p>Reserva {r.booking_id.slice(0, 6)} · {r.booking_date} {r.start_time.slice(0, 5)} · {formatPrice(r.deposit)}</p>
              {writable && <CashForm venue={venue.id} today={today} kind="refund" booking={r.booking_id} label="Registrar devolución ya realizada" />}
            </div>
          ))}
        </section>
      )}
      <section className={section} aria-labelledby="cash-close">
        <h2 id="cash-close" className="text-xl font-semibold">Cierre del día</h2>
        {closed ? (
          <>
            <p className="break-all text-sm">Cerró {closed.closed_by === account.data.user?.id ? 'tu cuenta' : closed.closed_by}
              {' · '}{new Date(closed.closed_at).toLocaleString('es-AR', { timeZone: TZ })}</p>
            <ul className="space-y-2 text-sm">
              {CASH_METHOD_KEYS.map((key) => {
                const expected = closingAmount(closed.expected, key)
                const counted = closingAmount(closed.counted, key)
                return <li key={key}>{CASH_METHODS[key]} · Sistema {formatPrice(expected)} · Contado {formatPrice(counted)} · Diferencia {formatPrice(counted - expected)}</li>
              })}
            </ul>
          </>
        ) : <CloseCashForm venue={venue.id} day={day} expected={balances} />}
      </section>
    </div>
  )
}
