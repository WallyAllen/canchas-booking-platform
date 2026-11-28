/** La parte de una tarifa (`pricing_rules`) que decide qué horas se pueden reservar. */
export interface TariffWindow {
  court_id: string
  day_of_week: number
  start_time: string
  end_time: string
}

/** Las 24 horas del día, para cuando no hay tarifa que acote. */
export const ALL_HOURS: number[] = Array.from({ length: 24 }, (_, h) => h)

/** "HH:MM[:SS]" -> minutos desde medianoche. */
export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':')
  return parseInt(h, 10) * 60 + parseInt(m ?? '0', 10)
}

/**
 * Día de la semana (0 = domingo) de una fecha `YYYY-MM-DD`.
 *
 * Se calcula en UTC a propósito: `new Date('2026-11-27').getDay()` devuelve el
 * jueves en un navegador de Argentina, porque parsea medianoche UTC y la corre
 * tres horas para atrás.
 */
export function dayOfWeekFromIsoDate(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

/** Un turno se puede reservar si su hora de inicio cae dentro de alguna tarifa de esa cancha. */
export function courtCoversHour(
  rules: TariffWindow[],
  courtId: string,
  dayOfWeek: number,
  hour: number
): boolean {
  return rules.some(
    (r) =>
      r.court_id === courtId &&
      r.day_of_week === dayOfWeek &&
      hour * 60 >= toMinutes(r.start_time) &&
      hour * 60 < toMinutes(r.end_time)
  )
}

/** Horas (0 a 23) con tarifa en al menos una de las canchas ese día de la semana. */
export function tariffHours(rules: TariffWindow[], courtIds: string[], dayOfWeek: number): number[] {
  return ALL_HOURS.filter((h) => courtIds.some((id) => courtCoversHour(rules, id, dayOfWeek, h)))
}

/**
 * Horas de la grilla del panel: las de las tarifas más la hora de inicio de cada
 * reserva del día.
 *
 * La grilla pública solo necesita las tarifas, pero el panel no puede esconder
 * una reserva: una carga manual en un horario sin tarifa, o una reserva hecha
 * antes de cambiar las tarifas, tiene que seguir apareciendo.
 */
export function calendarHours({
  rules,
  courtIds,
  date,
  bookingStartTimes,
}: {
  rules: TariffWindow[]
  courtIds: string[]
  date: string
  bookingStartTimes: string[]
}): number[] {
  const hours = new Set(tariffHours(rules, courtIds, dayOfWeekFromIsoDate(date)))
  for (const start of bookingStartTimes) {
    const hour = parseInt(start.split(':')[0], 10)
    if (hour >= 0 && hour <= 23) hours.add(hour)
  }
  return Array.from(hours).sort((a, b) => a - b)
}
