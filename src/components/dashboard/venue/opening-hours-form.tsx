import { saveOpeningHours } from '@/app/dashboard/schedule/settings-actions'
import { ScheduleForm } from '@/components/dashboard/schedule/schedule-form'
import type { Venue } from '@/types/domain'

const DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
export function OpeningHoursForm({ venue }: { venue: Venue }) {
  const hours = venue.opening_hours
  const config = hours && typeof hours === 'object' && !Array.isArray(hours) ? hours : {}
  return (
    <section className="space-y-3 rounded-xl border bg-card p-6">
      <h2 className="text-xl font-semibold">Horarios de apertura</h2>
      <p className="text-sm text-muted-foreground">
        Marcá los días que abre el predio. Un cierre anterior a la apertura corresponde al día siguiente.
      </p>
      <ScheduleForm action={saveOpeningHours} label="Guardar horarios">
        <input type="hidden" name="venue" value={venue.id} />
        {[1, 2, 3, 4, 5, 6, 0].map((d) => {
          const item = config[d]
          const window = item && typeof item === 'object' && !Array.isArray(item) ? item : {}
          return (
            <div key={d} className="flex flex-wrap items-center gap-3">
              <label className="flex w-28 items-center gap-2">
                <input
                  type="checkbox"
                  name={'enabled-' + d}
                  defaultChecked={Object.keys(config).length === 0 || !!item}
                />
                {DAYS[d]}
              </label>
              <input
                className="rounded border bg-background p-2"
                type="time"
                aria-label={'Apertura ' + DAYS[d]}
                name={'open-' + d}
                defaultValue={String(window.open ?? '00:00').slice(0, 5)}
              />
              <input
                className="rounded border bg-background p-2"
                type="time"
                aria-label={'Cierre ' + DAYS[d]}
                name={'close-' + d}
                defaultValue={String(window.close ?? '00:00')
                  .slice(0, 5)
                  .replace('24:00', '00:00')}
              />
            </div>
          )
        })}
      </ScheduleForm>
    </section>
  )
}
