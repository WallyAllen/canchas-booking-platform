import { toMinutes } from '@/lib/utils/scheduleHours'

const MIDNIGHT = 24 * 60

/**
 * Hora de fin (`HH:MM:SS`) de un turno que empieza en `startTime` y dura
 * `durationMinutes`, o `null` si pasa de medianoche o la duración no sirve.
 *
 * Un turno puede terminar justo a las `24:00:00`: Postgres lo acepta en una
 * columna `TIME`, y `booking_date + end_time` da la medianoche siguiente, que
 * es lo que usa el cron de la 023 para completarlo. Pasada la medianoche, el
 * fin quedaría antes que el inicio y ese cron lo completaría antes de jugarse.
 * Los turnos que cruzan el día llegan con la grilla configurable.
 */
export function slotEndTime(startTime: string, durationMinutes: number): string | null {
  if (!Number.isInteger(durationMinutes) || durationMinutes <= 0) return null

  const end = toMinutes(startTime) + durationMinutes
  if (!Number.isFinite(end) || end > MIDNIGHT) return null

  const hh = String(Math.floor(end / 60)).padStart(2, '0')
  const mm = String(end % 60).padStart(2, '0')
  return `${hh}:${mm}:00`
}
