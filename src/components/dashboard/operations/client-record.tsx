import { assignClientTurn, saveClientRecord } from '@/app/dashboard/clientes/actions'
import { bookingStatusLabel } from '@/lib/booking/statusLabels'
import { formatPrice } from '@/lib/utils/currency'
import type { Database } from '@/types/database'
import { ScheduleForm } from '@/components/dashboard/schedule/schedule-form'
import { OPERATION_FIELD } from './operation-filters'

type History = Database['public']['Functions']['venue_client_history']['Returns']

export function ClientRecordForm({ venue, client, player, name, phone, notes }: {
  venue: string
  client?: string
  player?: string
  name?: string | null
  phone?: string | null
  notes?: string
}) {
  return (
    <ScheduleForm action={saveClientRecord} label="Guardar ficha" resetOnSuccess={!client && !player}>
      <input type="hidden" name="venue" value={venue} />
      {client && <input type="hidden" name="client" value={client} />}
      {player ? <input type="hidden" name="player" value={player} /> : (
        <>
          <label className="grid gap-1 text-sm">Nombre
            <input className={OPERATION_FIELD} name="name" defaultValue={name ?? ''} maxLength={120} required />
          </label>
          <label className="grid gap-1 text-sm">Teléfono
            <input className={OPERATION_FIELD} name="phone" type="tel" defaultValue={phone ?? ''} maxLength={40} />
          </label>
        </>
      )}
      <label className="grid gap-1 text-sm">Notas internas
        <textarea className={OPERATION_FIELD} name="notes" defaultValue={notes ?? ''} rows={3} maxLength={2000} />
      </label>
    </ScheduleForm>
  )
}

export function AssignTurnForm({ client, type, turns }: {
  client: string
  type: 'booking' | 'fixed'
  turns: { id: string; label: string }[]
}) {
  if (!turns.length) return null
  return (
    <ScheduleForm action={assignClientTurn} label="Vincular a esta ficha">
      <input type="hidden" name="client" value={client} />
      <input type="hidden" name="type" value={type} />
      <label className="grid gap-1 text-sm">{type === 'booking' ? 'Últimos turnos manuales' : 'Serie de turnos fijos'}
        <select name="turn" defaultValue="" className={OPERATION_FIELD} required>
          <option value="">Elegí un turno</option>
          {turns.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
      </label>
    </ScheduleForm>
  )
}

export function ClientHistory({ entries }: { entries: History }) {
  const debt = entries.reduce((sum, e) => sum + Math.round(e.balance * 100), 0) / 100
  return (
    <div className="space-y-3">
      <h3 className="font-semibold">Historial en el complejo</h3>
      <p className="text-sm">Saldo pendiente {formatPrice(debt)} · Faltas {entries.filter((e) => e.status === 'no_show').length}</p>
      {!entries.length ? <p className="text-sm text-muted-foreground">Sin turnos asociados.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Turnos del cliente</caption>
            <thead><tr className="border-b">
              {['Fecha', 'Cancha', 'Estado', 'Saldo'].map((label) => <th key={label} scope="col" className="p-2">{label}</th>)}
            </tr></thead>
            <tbody>
              {entries.map((e, i) => (
                <tr key={`${e.turn_date}-${e.start_time}-${e.court_name}-${i}`} className="border-b">
                  <td className="p-2">{e.turn_date} · {e.start_time.slice(0, 5)}</td>
                  <td className="p-2">{e.court_name}</td>
                  <td className="p-2">{e.status === 'fixed' ? 'Turno fijo' : bookingStatusLabel(e.status)}</td>
                  <td className="p-2">{formatPrice(e.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
