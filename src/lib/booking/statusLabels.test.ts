import { describe, it, expect } from 'vitest'
import {
  BOOKING_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  bookingStatusLabel,
  paymentStatusLabel,
} from '@/lib/booking/statusLabels'

describe('etiquetas de estado (B7)', () => {
  it('traduce cada estado de reserva', () => {
    expect(bookingStatusLabel('pending')).toBe('Pendiente')
    expect(bookingStatusLabel('confirmed')).toBe('Confirmada')
    expect(bookingStatusLabel('cancelled')).toBe('Cancelada')
    expect(bookingStatusLabel('completed')).toBe('Completada')
    expect(bookingStatusLabel('no_show')).toBe('No se presentó')
  })

  it('traduce cada estado de pago', () => {
    expect(paymentStatusLabel('pending')).toBe('Pendiente')
    expect(paymentStatusLabel('awaiting_verification')).toBe('A verificar')
    expect(paymentStatusLabel('paid')).toBe('Pagado')
    expect(paymentStatusLabel('refunded')).toBe('Reembolsado')
  })

  it('nunca devuelve el valor crudo de la base', () => {
    for (const [value, label] of Object.entries({ ...BOOKING_STATUS_LABELS, ...PAYMENT_STATUS_LABELS })) {
      expect(label).not.toBe(value)
    }
  })

  it('tiene un texto para un estado vacío o desconocido', () => {
    expect(bookingStatusLabel(null)).toBe('Sin estado')
    expect(bookingStatusLabel('otro')).toBe('Sin estado')
    expect(paymentStatusLabel(undefined)).toBe('Sin estado')
  })
})
