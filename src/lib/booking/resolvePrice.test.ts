import { describe, it, expect } from 'vitest'
import { resolvePrice, type PriceRule } from '@/lib/booking/resolvePrice'

const FRIDAY = 5

/** Como las crea saveOffers: una base de todo el día y la promo encima. */
const base = (overrides: Partial<PriceRule> = {}): PriceRule => ({
  court_id: 'a',
  day_of_week: FRIDAY,
  start_time: '00:00:00',
  end_time: '23:59:00',
  price: 20000,
  promo_price: null,
  is_promo_active: false,
  ...overrides,
})

const promo = (overrides: Partial<PriceRule> = {}): PriceRule =>
  base({ start_time: '14:00:00', end_time: '16:00:00', promo_price: 16000, is_promo_active: true, ...overrides })

describe('resolvePrice', () => {
  it('sin promo devuelve el precio de la tarifa', () => {
    expect(resolvePrice([base()], 'a', FRIDAY, '20:00')).toBe(20000)
  })

  it('con promo activa en ese horario gana la promo, sin importar el orden de las filas', () => {
    expect(resolvePrice([base(), promo()], 'a', FRIDAY, '15:00')).toBe(16000)
    expect(resolvePrice([promo(), base()], 'a', FRIDAY, '15:00')).toBe(16000)
  })

  it('fuera del horario de la promo vuelve al precio base', () => {
    expect(resolvePrice([base(), promo()], 'a', FRIDAY, '13:00')).toBe(20000)
    // El fin de una franja es exclusivo, igual que en la grilla: la promo de 14 a 16 no cubre las 16.
    expect(resolvePrice([base(), promo()], 'a', FRIDAY, '16:00')).toBe(20000)
  })

  it('ignora una promo desactivada o sin precio', () => {
    expect(resolvePrice([base(), promo({ is_promo_active: false })], 'a', FRIDAY, '15:00')).toBe(20000)
    expect(resolvePrice([base(), promo({ promo_price: null })], 'a', FRIDAY, '15:00')).toBe(20000)
  })

  it('sin tarifa para ese horario devuelve null', () => {
    expect(resolvePrice([], 'a', FRIDAY, '20:00')).toBeNull()
    expect(resolvePrice([base({ start_time: '08:00:00', end_time: '12:00:00' })], 'a', FRIDAY, '20:00')).toBeNull()
  })

  it('solo mira la cancha y el día pedidos', () => {
    expect(resolvePrice([base({ court_id: 'b' })], 'a', FRIDAY, '20:00')).toBeNull()
    expect(resolvePrice([base({ day_of_week: 4 })], 'a', FRIDAY, '20:00')).toBeNull()
  })

  it('acepta la hora con o sin segundos', () => {
    expect(resolvePrice([base()], 'a', FRIDAY, '20:00:00')).toBe(20000)
  })
})
