import { describe, it, expect } from 'vitest'
import { slotEndTime } from '@/lib/booking/slotEndTime'

describe('slotEndTime', () => {
  it('suma la duración de la cancha al inicio', () => {
    expect(slotEndTime('20:00:00', 60)).toBe('21:00:00')
    expect(slotEndTime('20:00', 90)).toBe('21:30:00')
  })

  it('acepta un turno que termina justo a medianoche (23:00 + 60)', () => {
    expect(slotEndTime('23:00:00', 60)).toBe('24:00:00')
  })

  it('rechaza un turno que pasa de medianoche (23:00 + 90)', () => {
    expect(slotEndTime('23:00:00', 90)).toBeNull()
  })

  it('rechaza una duración inválida', () => {
    expect(slotEndTime('20:00:00', 0)).toBeNull()
    expect(slotEndTime('20:00:00', Number.NaN)).toBeNull()
  })
})
