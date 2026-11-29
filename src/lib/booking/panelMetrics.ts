import { toArgentinaDate } from '@/lib/utils/dates'

/** Lo que necesitan las métricas del resumen de cada reserva. */
export interface MetricBooking {
  booking_date: string
  created_at: string
  status: string | null
  payment_status: string | null
  source: string | null
  total_price: number | null
  deposit_amount: number | null
}

/**
 * Seña cobrada en un mes (`aaaa-mm`), en hora argentina.
 *
 * Cuenta las reservas con `payment_status = 'paid'`, también las canceladas
 * con menos de 6 h, porque esa seña la retiene el complejo. Una devuelta pasa a
 * `refunded` y no cuenta. No hay columna con la fecha del pago: se usa
 * `created_at`, porque la seña se paga al reservar (Mercado Pago en minutos,
 * transferencia en horas).
 */
export function depositCollectedInMonth(bookings: MetricBooking[], month: string): number {
  return bookings
    .filter((b) => b.payment_status === 'paid' && toArgentinaDate(b.created_at).startsWith(`${month}-`))
    .reduce((sum, b) => sum + (b.deposit_amount ?? 0), 0)
}

/**
 * Saldo que falta cobrar en el lugar por los turnos confirmados de un día.
 *
 * Por reserva es el total menos la seña pagada. Una reserva manual marcada como
 * pagada ya está cobrada entera. No cuenta las completadas (el turno ya se
 * jugó), las que no se presentaron, las canceladas ni las pendientes de pago.
 * Se termina de definir con la caja.
 */
export function balanceDueOn(bookings: MetricBooking[], date: string): number {
  return bookings
    .filter((b) => b.booking_date === date && b.status === 'confirmed')
    .reduce((sum, b) => {
      const total = b.total_price ?? 0
      if (b.payment_status !== 'paid') return sum + total
      if (b.source === 'manual') return sum
      return sum + Math.max(0, total - (b.deposit_amount ?? 0))
    }, 0)
}
