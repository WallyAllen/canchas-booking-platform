import { CASH_METHOD_KEYS, CASH_METHODS, cashTotals, operationVenue } from '@/lib/booking/dailyOperations'
import { formatPrice } from '@/lib/utils/currency'
import { addDays, isIsoDate, todayArgentina } from '@/lib/utils/dates'
import { OperationFilters, OPERATION_FIELD } from '@/components/dashboard/operations/operation-filters'

function occupancy(occupied: number, available: number) {
  return available ? `${occupied}/${available} · ${Math.round(occupied * 100 / available)} %` : '—'
}

export default async function StatisticsPage({ searchParams }: {
  searchParams: { venue?: string; from?: string; to?: string }
}) {
  const { db, venue, venues } = await operationVenue(searchParams.venue)
  const today = todayArgentina()
  const to = isIsoDate(searchParams.to) && searchParams.to <= today ? searchParams.to : today
  const defaultFrom = addDays(to, -6)
  const from = isIsoDate(searchParams.from) && searchParams.from <= to ? searchParams.from : defaultFrom
  const valid = addDays(from, 30) >= to
  const range = { p_venue: venue.id, p_from: from, p_to: to }
  const [slots, activity, cash] = await Promise.all([
    valid ? db.rpc('venue_daily_stats', range) : null,
    valid ? db.rpc('venue_activity_totals', range) : null,
    valid ? db.rpc('cash_activity_totals', range) : null,
  ])
  for (const result of [slots, activity, cash]) if (result?.error) throw result.error
  const counts = slots?.data ?? []
  const hours = Array.from(new Set(counts.map((s) => s.hour_start)))
  const bySlot = new Map(counts.map((s) => [`${s.court_id}-${s.hour_start}`, s]))
  const gross = cashTotals((cash?.data ?? []).filter((e) => ['balance', 'deposit', 'buffet_sale'].includes(e.kind)))
  const net = cashTotals(cash?.data ?? [])
  const frequent = (activity?.data ?? []).filter((row) => row.client && row.visits > 0)

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Estadísticas</h1>
      <OperationFilters venue={venue.id} venues={venues}>
        <label className="grid gap-1 text-sm">Desde
          <input name="from" type="date" defaultValue={from} max={today} className={OPERATION_FIELD} required />
        </label>
        <label className="grid gap-1 text-sm">Hasta
          <input name="to" type="date" defaultValue={to} max={today} className={OPERATION_FIELD} required />
        </label>
      </OperationFilters>
      {!valid ? <p role="alert">Elegí un período de hasta 31 días.</p> : (
        <>
          <section className="space-y-3 rounded-xl border bg-card p-4">
            <h2 className="text-xl font-semibold">Ocupación por cancha y hora de inicio</h2>
            <p className="text-sm text-muted-foreground">Turnos ocupados sobre los habilitados según la grilla actual. Incluye turnos fijos y reservas confirmadas o completadas.</p>
            {!hours.length ? <p className="text-sm">Sin horarios habilitados en el período.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full whitespace-nowrap text-left text-sm">
                  <caption className="sr-only">Ocupación por hora y cancha</caption>
                  <thead><tr className="border-b">
                    <th scope="col" className="p-2">Hora</th>
                    {venue.courts.map((c) => <th scope="col" key={c.id} className="p-2">{c.name}</th>)}
                  </tr></thead>
                  <tbody>
                    {hours.map((hour) => (
                      <tr className="border-b" key={hour}>
                        <th scope="row" className="p-2">{String(hour).padStart(2, '0')}:00</th>
                        {venue.courts.map((c) => {
                          const row = bySlot.get(`${c.id}-${hour}`)
                          return <td className="p-2" key={c.id}>{row ? occupancy(row.occupied, row.slots) : '—'}</td>
                        })}
                      </tr>
                    ))}
                  </tbody>
                  <tfoot><tr>
                    <th scope="row" className="p-2">Total</th>
                    {venue.courts.map((c) => {
                      const rows = counts.filter((s) => s.court_id === c.id)
                      return <td className="p-2" key={c.id}>{occupancy(
                        rows.reduce((sum, s) => sum + s.occupied, 0), rows.reduce((sum, s) => sum + s.slots, 0),
                      )}</td>
                    })}
                  </tr></tfoot>
                </table>
              </div>
            )}
          </section>
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="space-y-3 rounded-xl border bg-card p-4">
              <h2 className="text-xl font-semibold">Ingresos por medio de pago</h2>
              <dl className="space-y-2 text-sm">
                {CASH_METHOD_KEYS.map((key) => (
                  <div className="grid gap-1 border-b pb-2 sm:grid-cols-2" key={key}>
                    <dt>{CASH_METHODS[key]}</dt>
                    <dd>Cobrado {formatPrice(gross[key])} · Neto {formatPrice(net[key])}</dd>
                  </div>
                ))}
              </dl>
            </section>
            <section className="space-y-3 rounded-xl border bg-card p-4">
              <h2 className="text-xl font-semibold">Cancelaciones y clientes frecuentes</h2>
              <p className="text-sm">Reservas canceladas en el período · {activity?.data?.[0]?.cancelled ?? 0}</p>
              {!frequent.length ? <p className="text-sm text-muted-foreground">Sin visitas asociadas a fichas en el período.</p> : (
                <ol className="space-y-2 pl-5 text-sm">
                  {frequent.map((row, i) => <li className="list-decimal" key={`${row.client}-${i}`}>{row.client} · {row.visits} {row.visits === 1 ? 'visita' : 'visitas'}</li>)}
                </ol>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  )
}
