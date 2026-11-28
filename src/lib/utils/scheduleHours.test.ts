import { describe, it, expect } from 'vitest'
import { calendarHours, dayOfWeekFromIsoDate, isSlotOccupied } from '@/lib/utils/scheduleHours'

// 2026-11-27 es viernes (day_of_week = 5).
const FRIDAY = '2026-11-27'

const rule = (court_id: string, day_of_week: number, start_time: string, end_time: string) => ({
  court_id,
  day_of_week,
  start_time,
  end_time,
})

describe('dayOfWeekFromIsoDate', () => {
  it('no se corre al día anterior por el huso horario', () => {
    expect(dayOfWeekFromIsoDate(FRIDAY)).toBe(5)
    expect(dayOfWeekFromIsoDate('2026-11-29')).toBe(0)
  })
})

describe('calendarHours (B1)', () => {
  it('muestra una reserva a las 10 cuando la tarifa cubre la mañana', () => {
    const hours = calendarHours({
      rules: [rule('a', 5, '08:00:00', '23:59:00')],
      courtIds: ['a'],
      date: FRIDAY,
      bookingStartTimes: ['10:00:00'],
    })
    expect(hours).toContain(10)
    expect(hours[0]).toBe(8)
    expect(hours[hours.length - 1]).toBe(23)
  })

  it('muestra una reserva a las 10 aunque ninguna tarifa cubra esa hora', () => {
    const hours = calendarHours({
      rules: [rule('a', 5, '16:00:00', '23:59:00')],
      courtIds: ['a'],
      date: FRIDAY,
      bookingStartTimes: ['10:00:00'],
    })
    expect(hours).toEqual([10, 16, 17, 18, 19, 20, 21, 22, 23])
  })

  it('usa solo las tarifas del día de la semana de la fecha', () => {
    const hours = calendarHours({
      rules: [rule('a', 4, '08:00:00', '12:00:00'), rule('a', 5, '18:00:00', '20:00:00')],
      courtIds: ['a'],
      date: FRIDAY,
      bookingStartTimes: [],
    })
    expect(hours).toEqual([18, 19])
  })

  it('ignora tarifas de canchas que no están en la grilla', () => {
    const hours = calendarHours({
      rules: [rule('otra', 5, '08:00:00', '10:00:00'), rule('a', 5, '20:00:00', '22:00:00')],
      courtIds: ['a'],
      date: FRIDAY,
      bookingStartTimes: [],
    })
    expect(hours).toEqual([20, 21])
  })

  it('devuelve una lista vacía sin tarifas ni reservas', () => {
    expect(
      calendarHours({ rules: [], courtIds: ['a'], date: FRIDAY, bookingStartTimes: [] })
    ).toEqual([])
  })
})

describe('isSlotOccupied (B9)', () => {
  const bookings = [
    { court_id: 'a', start_time: '20:00:00', status: 'confirmed' },
    { court_id: 'a', start_time: '18:00:00', status: 'cancelled' },
    { court_id: 'b', start_time: '19:00:00', status: 'pending' },
  ]

  it('una reserva vigente ocupa la celda de su hora de inicio', () => {
    expect(isSlotOccupied(bookings, 'a', 20)).toBe(true)
    expect(isSlotOccupied(bookings, 'b', 19)).toBe(true)
  })

  it('una reserva cancelada libera la celda, igual que el índice único de la 008', () => {
    expect(isSlotOccupied(bookings, 'a', 18)).toBe(false)
  })

  it('no mezcla canchas ni horas', () => {
    expect(isSlotOccupied(bookings, 'b', 20)).toBe(false)
    expect(isSlotOccupied(bookings, 'a', 21)).toBe(false)
  })
})
