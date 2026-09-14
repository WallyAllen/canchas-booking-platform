import type { Booking } from "@/types/domain"

/**
 * Reglas de cancelación y reprogramación.
 *
 * Reemplaza a `lib/credits/manager.ts`. El sistema de créditos se eliminó: toda
 * devolución es en dinero, y la hace el Complejo, que es quien recibió la Seña
 * (cláusula 6.4 de los Términos). La Plataforma no percibe ni retiene ese
 * dinero, así que acá no se mueve plata: solo se decide qué corresponde.
 */

/**
 * Solo las columnas que estas funciones leen. Un `Pick` en vez de `Booking`
 * entero porque las llaman también con filas que traen joins (profiles, courts,
 * venues) y con objetos armados en los tests: lo que importa es que tengan la
 * fecha, la hora y el precio.
 */
type BookingTiming = Pick<Booking, 'booking_date' | 'start_time' | 'total_price'>

export type CancellationPolicy = {
  canCancel: boolean
  /** 'refund': corresponde devolución en dinero. 'forfeit': la Seña queda para el Complejo. */
  refundType: 'refund' | 'forfeit'
  refundAmount: number
  reason: string
}

/**
 * Argentina no observa horario de verano: el offset es siempre -03:00.
 * Sin este offset, `new Date()` interpreta la cadena en la zona del proceso
 * que corre el código (ART en una máquina local, UTC en Vercel), y la
 * ventana de cancelación queda corrida según dónde se ejecute.
 */
export function parseBookingDateTime(bookingDate: string, startTime: string): Date {
  return new Date(`${bookingDate}T${startTime}-03:00`)
}

export function calculateCancellationPolicy(booking: BookingTiming): CancellationPolicy {
  const now = new Date()
  const bookingDate = parseBookingDateTime(booking.booking_date, booking.start_time)
  const diffHours = (bookingDate.getTime() - now.getTime()) / (1000 * 60 * 60)

  // Si ya pasó o está por ocurrir en 1 hora, no se puede cancelar
  if (diffHours <= 1) {
    return {
      canCancel: false,
      refundType: 'forfeit',
      refundAmount: 0,
      reason: 'No se puede cancelar con menos de 1 hora de anticipación.'
    }
  }

  // > 6 horas -> devolución del 100% de la Seña, en dinero (cláusula 7.2)
  if (diffHours >= 6) {
    // La seña real que corresponde devolver (30% del total como seña mínima).
    const depositAmount = Math.ceil(booking.total_price * 0.3)
    return {
      canCancel: true,
      refundType: 'refund',
      refundAmount: depositAmount,
      reason: 'Cancelación con más de 6hs de anticipación. Te devuelven la seña.'
    }
  }

  // < 6 horas y > 1 hora -> se pierde la seña (cláusula 7.3)
  return {
    canCancel: true,
    refundType: 'forfeit',
    refundAmount: 0,
    reason: 'Cancelación con menos de 6hs de anticipación. Perdés la seña abonada.'
  }
}

export function canReschedule(booking: Pick<Booking, 'booking_date' | 'start_time'>) {
  const now = new Date()
  const bookingDate = parseBookingDateTime(booking.booking_date, booking.start_time)
  const diffHours = (bookingDate.getTime() - now.getTime()) / (1000 * 60 * 60)

  if (diffHours >= 2) {
    return { allowed: true, reason: 'Reprogramación permitida.' }
  }

  return { allowed: false, reason: 'Reprogramación no permitida con menos de 2 horas de anticipación.' }
}
