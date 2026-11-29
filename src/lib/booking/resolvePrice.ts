import { toMinutes, type TariffWindow } from '@/lib/utils/scheduleHours'

/** Una fila de `pricing_rules` con lo necesario para calcular el precio. */
export interface PriceRule extends TariffWindow {
  price: number
  promo_price: number | null
  is_promo_active: boolean
}

function hasActivePromo(rule: PriceRule): rule is PriceRule & { promo_price: number } {
  return rule.is_promo_active && rule.promo_price !== null && rule.promo_price > 0
}

/**
 * Precio de un turno según las tarifas de la cancha, o `null` si ninguna tarifa
 * cubre ese día y hora.
 *
 * `saveOffers` guarda una tarifa base de todo el día y las promos encima, así
 * que un mismo horario puede tener varias filas. Gana la promo activa (la más
 * barata si hay más de una) y, si no hay, la base más barata. El resultado no
 * depende del orden en que la base devuelve las filas.
 *
 * Una tarifa cubre el turno si su inicio cae en `[start_time, end_time)`, igual
 * que en la grilla: la promo de 14 a 16 no aplica al turno de las 16.
 *
 * @param day  Día de la semana, 0 = domingo.
 * @param time Hora de inicio, `HH:MM` o `HH:MM:SS`.
 */
export function resolvePrice(
  rules: PriceRule[],
  courtId: string,
  day: number,
  time: string
): number | null {
  const start = toMinutes(time)
  const covering = rules.filter(
    (r) =>
      r.court_id === courtId &&
      r.day_of_week === day &&
      start >= toMinutes(r.start_time) &&
      start < toMinutes(r.end_time)
  )
  if (covering.length === 0) return null

  const promos = covering.filter(hasActivePromo).map((r) => r.promo_price)
  if (promos.length > 0) return Math.min(...promos)

  return Math.min(...covering.map((r) => r.price))
}
