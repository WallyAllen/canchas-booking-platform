/** Timezone for Argentina (used for all date/time formatting). */
export const TZ = 'America/Argentina/Buenos_Aires'

/** `en-CA` formatea directo como `aaaa-mm-dd`, sin partir el texto de `es-AR`. */
const DATE_IN_ARGENTINA = new Intl.DateTimeFormat('en-CA', { timeZone: TZ })

/**
 * Returns today's date in YYYY-MM-DD format using Argentina timezone.
 *
 * Usá esto y no `new Date().toISOString().split('T')[0]`, que da la fecha de
 * UTC: desde las 21 h de Argentina ya es el día siguiente.
 */
export function todayArgentina(): string {
  return DATE_IN_ARGENTINA.format(new Date())
}

/** Fecha `aaaa-mm-dd` en Argentina de un instante, por ejemplo un `created_at` (UTC). */
export function toArgentinaDate(instant: string | Date): string {
  return DATE_IN_ARGENTINA.format(new Date(instant))
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

function daysInMonth(year: number, month: number): number {
  return [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]
}

/**
 * Suma (o resta, con `days` negativo) días a una fecha `aaaa-mm-dd`.
 *
 * Trabaja sobre la cadena, sin `Date`: armar un `Date` y volver con
 * `toISOString()` corre la fecha según el huso de quien ejecuta el código.
 */
export function addDays(date: string, days: number): string {
  const match = ISO_DATE.exec(date)
  if (!match) throw new Error(`addDays: fecha inválida "${date}", se esperaba aaaa-mm-dd`)

  let year = Number(match[1])
  let month = Number(match[2])
  let day = Number(match[3]) + days

  while (day > daysInMonth(year, month)) {
    day -= daysInMonth(year, month)
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }
  while (day < 1) {
    month -= 1
    if (month < 1) {
      month = 12
      year -= 1
    }
    day += daysInMonth(year, month)
  }

  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** `true` si el texto es una fecha `aaaa-mm-dd` (por ejemplo, un `?date=` de la URL). */
export function isIsoDate(value: string | undefined): value is string {
  if (!value || !ISO_DATE.test(value)) return false
  const [year,month,day] = value.split('-').map(Number)
  return year>0 && month>=1 && month<=12 && day>=1 && day<=daysInMonth(year,month)
}

/**
 * Formats a booking date string (YYYY-MM-DD) as a human-readable Spanish label.
 * @example formatBookingDate('2024-03-15') → 'Viernes, 15 de marzo'
 */
export function formatBookingDate(dateStr: string): string {
  // Parse as UTC midnight and adjust to Argentina timezone
  const [year, month, day] = dateStr.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.toLocaleDateString('es-AR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

/**
 * Formats a time string HH:MM to a 12-hour display with AM/PM.
 * @example formatTime('14:00') → '2:00 PM'
 */
export function formatTime(time: string): string {
  const [hours, minutes] = time.split(':').map(Number)
  const period = hours >= 12 ? 'PM' : 'AM'
  const h = hours % 12 || 12
  return `${h}:${String(minutes).padStart(2, '0')} ${period}`
}

/**
 * Checks if a given date string (YYYY-MM-DD) is in the past relative to Argentina timezone.
 */
export function isPastDate(dateStr: string): boolean {
  const today = todayArgentina()
  return dateStr < today
}

/**
 * Returns the number of hours between a booking datetime and now.
 * Used for cancellation window checks.
 *
 * `startTime` may arrive as `HH:MM` or `HH:MM:SS` (Postgres `TIME` columns
 * round-trip through PostgREST as `HH:MM:SS`) — normalize to `HH:MM` before
 * building the ISO string, or the trailing `:00` doubles up into an invalid
 * date and every caller silently receives `NaN`.
 */
export function hoursUntilBooking(bookingDate: string, startTime: string): number {
  const time = startTime.length > 5 ? startTime.slice(0, 5) : startTime
  const bookingDateTime = new Date(`${bookingDate}T${time}:00-03:00`)
  if (Number.isNaN(bookingDateTime.getTime())) {
    throw new Error(`hoursUntilBooking: fecha/hora inválida (bookingDate="${bookingDate}", startTime="${startTime}")`)
  }
  const now = new Date()
  return (bookingDateTime.getTime() - now.getTime()) / (1000 * 60 * 60)
}
