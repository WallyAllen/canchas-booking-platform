import { describe, it, expect } from 'vitest'
import { balanceDueOn, depositCollectedInMonth, type MetricBooking } from '@/lib/booking/panelMetrics'

const booking = (overrides: Partial<MetricBooking> = {}): MetricBooking => ({
  booking_date: '2026-11-27',
  created_at: '2026-11-20T15:00:00Z',
  status: 'confirmed',
  payment_status: 'paid',
  source: 'platform',
  total_price: 20000,
  deposit_amount: 6000,
  ...overrides,
})

describe('depositCollectedInMonth (B6)', () => {
  it('suma la seña de las reservas pagadas en el mes', () => {
    const bookings = [booking(), booking({ deposit_amount: 4500 })]
    expect(depositCollectedInMonth(bookings, '2026-11')).toBe(10500)
  })

  it('no suma señas sin pagar ni devueltas', () => {
    const bookings = [
      booking({ payment_status: 'pending' }),
      booking({ payment_status: 'awaiting_verification' }),
      booking({ payment_status: 'refunded', status: 'cancelled' }),
    ]
    expect(depositCollectedInMonth(bookings, '2026-11')).toBe(0)
  })

  it('suma la seña que el complejo retuvo por una cancelación con menos de 6 h', () => {
    expect(depositCollectedInMonth([booking({ status: 'cancelled' })], '2026-11')).toBe(6000)
  })

  it('cuenta el mes en hora argentina: las 23 h del 30/11 son noviembre aunque en UTC ya sea diciembre', () => {
    const lateNovember = booking({ created_at: '2026-12-01T02:00:00Z' })
    expect(depositCollectedInMonth([lateNovember], '2026-11')).toBe(6000)
    expect(depositCollectedInMonth([lateNovember], '2026-12')).toBe(0)
  })

  it('ignora una seña nula', () => {
    expect(depositCollectedInMonth([booking({ deposit_amount: null })], '2026-11')).toBe(0)
  })
})

describe('balanceDueOn (B6)', () => {
  it('es el total menos la seña pagada de las reservas confirmadas del día', () => {
    expect(balanceDueOn([booking()], '2026-11-27')).toBe(14000)
  })

  it('sin seña pagada falta cobrar el total', () => {
    expect(balanceDueOn([booking({ payment_status: 'pending', source: 'manual', deposit_amount: 0 })], '2026-11-27')).toBe(20000)
  })

  it('una reserva manual pagada ya está cobrada entera', () => {
    expect(balanceDueOn([booking({ source: 'manual', deposit_amount: 0 })], '2026-11-27')).toBe(0)
  })

  it('solo cuenta las confirmadas de ese día', () => {
    const bookings = [
      booking({ booking_date: '2026-11-28' }),
      booking({ status: 'cancelled' }),
      booking({ status: 'pending' }),
      booking({ status: 'completed' }),
      booking({ status: 'no_show' }),
    ]
    expect(balanceDueOn(bookings, '2026-11-27')).toBe(0)
  })

  it('nunca da negativo', () => {
    expect(balanceDueOn([booking({ deposit_amount: 25000 })], '2026-11-27')).toBe(0)
  })
})
