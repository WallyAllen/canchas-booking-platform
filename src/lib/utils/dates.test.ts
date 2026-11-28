/* eslint-disable @typescript-eslint/no-unused-vars */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  todayArgentina,
  addDays,
  isIsoDate,
  formatBookingDate,
  formatTime,
  isPastDate,
  hoursUntilBooking,
  TZ,
} from '@/lib/utils/dates'

describe('dates utils', () => {
  describe('TZ', () => {
    it('exports the Argentina timezone constant', () => {
      expect(TZ).toBe('America/Argentina/Buenos_Aires')
    })
  })

  describe('formatBookingDate', () => {
    it('formats a date string to a human-readable Spanish date', () => {
      const result = formatBookingDate('2024-03-15')
      expect(result).toMatch(/marzo/i)
      expect(result).toMatch(/2024/)
      expect(result).toContain('15')
    })
  })

  describe('formatTime', () => {
    it('formats afternoon time with PM', () => {
      expect(formatTime('14:00')).toContain('PM')
    })

    it('formats morning time with AM', () => {
      expect(formatTime('09:30')).toContain('AM')
      expect(formatTime('09:30')).toContain('9:30')
    })

    it('formats midnight correctly', () => {
      expect(formatTime('00:00')).toContain('12:00')
      expect(formatTime('00:00')).toContain('AM')
    })

    it('formats noon correctly', () => {
      expect(formatTime('12:00')).toContain('12:00')
      expect(formatTime('12:00')).toContain('PM')
    })
  })

  // B5: el panel calculaba "hoy" con toISOString(), que da la fecha de UTC.
  describe('todayArgentina', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    it('a las 23:30 ART devuelve el mismo día, aunque en UTC ya sea el siguiente', () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-11-27T23:30:00-03:00'))
      expect(new Date().toISOString().split('T')[0]).toBe('2026-11-28') // el cálculo viejo
      expect(todayArgentina()).toBe('2026-11-27')
    })

    it('a las 00:30 ART ya devuelve el día nuevo', () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-11-28T00:30:00-03:00'))
      expect(todayArgentina()).toBe('2026-11-28')
    })
  })

  describe('addDays', () => {
    it('suma y resta dentro del mes', () => {
      expect(addDays('2026-11-27', 1)).toBe('2026-11-28')
      expect(addDays('2026-11-27', -1)).toBe('2026-11-26')
    })

    it('cruza fin de mes para los dos lados', () => {
      expect(addDays('2026-11-30', 1)).toBe('2026-12-01')
      expect(addDays('2026-12-01', -1)).toBe('2026-11-30')
      expect(addDays('2026-01-31', 1)).toBe('2026-02-01')
    })

    it('cruza fin de año', () => {
      expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
      expect(addDays('2027-01-01', -1)).toBe('2026-12-31')
    })

    it('respeta febrero en años bisiestos y no bisiestos', () => {
      expect(addDays('2026-02-28', 1)).toBe('2026-03-01')
      expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
      expect(addDays('2028-03-01', -1)).toBe('2028-02-29')
      expect(addDays('2100-02-28', 1)).toBe('2100-03-01')
    })

    it('suma saltos de más de un mes', () => {
      expect(addDays('2026-11-27', 40)).toBe('2027-01-06')
      expect(addDays('2026-11-27', -365)).toBe('2025-11-27')
    })

    it('rechaza una fecha mal formada', () => {
      expect(() => addDays('27/11/2026', 1)).toThrow()
    })
  })

  describe('isIsoDate', () => {
    it('acepta aaaa-mm-dd y rechaza lo demás', () => {
      expect(isIsoDate('2026-11-27')).toBe(true)
      expect(isIsoDate('27/11/2026')).toBe(false)
      expect(isIsoDate('2026-11-27T00:00')).toBe(false)
      expect(isIsoDate(undefined)).toBe(false)
    })
  })

  describe('isPastDate', () => {
    it('returns true for past dates', () => {
      expect(isPastDate('2020-01-01')).toBe(true)
    })

    it('returns false for future dates', () => {
      expect(isPastDate('2099-12-31')).toBe(false)
    })
  })

  describe('hoursUntilBooking', () => {
    it('returns negative hours for past bookings', () => {
      const hours = hoursUntilBooking('2020-01-01', '09:00')
      expect(hours).toBeLessThan(0)
    })

    it('returns positive hours for future bookings', () => {
      const hours = hoursUntilBooking('2099-12-31', '23:00')
      expect(hours).toBeGreaterThan(0)
    })
  })
})
