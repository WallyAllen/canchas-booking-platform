import { addCourtBlock, removeCourtBlock } from '@/app/dashboard/schedule/settings-actions'
import { ScheduleForm } from './schedule-form'
import type { Database } from '@/types/database'

type Entry = Database['public']['Tables']['court_calendar_entries']['Row']
export function CourtBlocks({
  courts,
  blocks,
  date,
}: {
  courts: { id: string; name: string }[]
  blocks: Entry[]
  date: string
}) {
  const field = 'w-full rounded border bg-background p-2'
  return (
    <section className="space-y-4 rounded-xl border bg-card p-4">
      <h2 className="text-lg font-semibold">Bloqueos de cancha</h2>
      <details>
        <summary className="cursor-pointer py-2 font-medium">Agregar bloqueo</summary>
        <ScheduleForm action={addCourtBlock} label="Bloquear horario">
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              Cancha
              <select name="court" required className={field}>
                {courts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Motivo
              <select name="reason" className={field}>
                <option value="mantenimiento">Mantenimiento</option>
                <option value="lluvia">Lluvia</option>
                <option value="torneo">Torneo</option>
                <option value="evento">Evento privado</option>
              </select>
            </label>
            <label>
              Desde
              <input
                type="datetime-local"
                name="start"
                className={field}
                defaultValue={date + 'T09:00'}
                required
              />
            </label>
            <label>
              Hasta
              <input
                type="datetime-local"
                name="end"
                className={field}
                defaultValue={date + 'T10:00'}
                required
              />
            </label>
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="rain" className="mt-1" />
            Por lluvia en cancha descubierta, confirmo cancelar los turnos afectados y gestionar la devolución
            íntegra de las señas.
          </label>
        </ScheduleForm>
      </details>
      {blocks.map((b) => (
        <div key={b.id} className="rounded border p-3">
          <p className="font-medium">
            {courts.find((c) => c.id === b.court_id)?.name} · {b.reason}
          </p>
          <p className="mb-2 text-sm">
            {b.starts_at.slice(0, 16).replace('T', ' ')} a {b.ends_at.slice(0, 16).replace('T', ' ')}
          </p>
          <ScheduleForm action={removeCourtBlock} label="Levantar bloqueo">
            <input type="hidden" name="block" value={b.id} />
          </ScheduleForm>
        </div>
      ))}
    </section>
  )
}
