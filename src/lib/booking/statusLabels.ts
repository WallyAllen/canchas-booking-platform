import type { Booking } from '@/types/domain'

export type BookingStatus = Booking['status']
export type PaymentStatus = Booking['payment_status']

/**
 * Texto que ve el complejo para cada estado de reserva. Es el único lugar
 * donde viven: el panel mostraba el valor crudo («confirmed») o «No Show», y el
 * listado rotulaba como «No Show» cualquier reserva `pending`.
 *
 * `Record` sobre el tipo de la base hace que un estado nuevo no compile hasta
 * tener su texto.
 */
export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  pending: 'Pendiente',
  confirmed: 'Confirmada',
  cancelled: 'Cancelada',
  completed: 'Completada',
  no_show: 'No se presentó',
}

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: 'Pendiente',
  awaiting_verification: 'A verificar',
  paid: 'Pagado',
  refunded: 'Reembolsado',
}

const UNKNOWN = 'Sin estado'

function labelFrom<K extends string>(labels: Record<K, string>, value: string | null | undefined): string {
  return value && Object.hasOwn(labels, value) ? labels[value as K] : UNKNOWN
}

export function bookingStatusLabel(status: string | null | undefined): string {
  return labelFrom(BOOKING_STATUS_LABELS, status)
}

export function paymentStatusLabel(status: string | null | undefined): string {
  return labelFrom(PAYMENT_STATUS_LABELS, status)
}
