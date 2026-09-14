import { describe, expect, it, vi, beforeEach, afterEach, beforeAll, afterAll } from "vitest"
import { calculateCancellationPolicy, canReschedule } from "./policy"

describe("Política de cancelación y reprogramación", () => {
  let originalTZ: string | undefined

  beforeAll(() => {
    // Fuerza el proceso a UTC, como corre en Vercel. Si esto se omite, los
    // tests pasan igual en una máquina en ART y no detectan el bug de offset.
    originalTZ = process.env.TZ
    process.env.TZ = "UTC"
  })

  afterAll(() => {
    process.env.TZ = originalTZ
  })

  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("should not allow cancellation with less than 1 hour notice", () => {
    // Turno a las 11:30 ART. "Ahora" es 11:00 ART = 14:00 UTC (0.5 horas antes).
    vi.setSystemTime(new Date("2024-10-10T14:00:00Z"))

    const booking = {
      booking_date: "2024-10-10",
      start_time: "11:30:00",
      total_price: 10000
    } as import("@/types/domain").Booking

    const policy = calculateCancellationPolicy(booking)
    expect(policy.canCancel).toBe(false)
    expect(policy.refundAmount).toBe(0)
  })

  it("should refund the deposit (30%) with more than 6 hours notice", () => {
    // Turno a las 15:00 ART. "Ahora" es 08:00 ART = 11:00 UTC (7 horas antes).
    vi.setSystemTime(new Date("2024-10-10T11:00:00Z"))

    const booking = {
      booking_date: "2024-10-10",
      start_time: "15:00:00",
      total_price: 10000
    } as import("@/types/domain").Booking

    const policy = calculateCancellationPolicy(booking)
    expect(policy.canCancel).toBe(true)
    expect(policy.refundType).toBe("refund")
    expect(policy.refundAmount).toBe(3000)
  })

  it("should forfeit deposit with less than 6 hours and more than 1 hour notice", () => {
    // Turno a las 15:00 ART. "Ahora" es 12:00 ART = 15:00 UTC (3 horas antes).
    vi.setSystemTime(new Date("2024-10-10T15:00:00Z"))

    const booking = {
      booking_date: "2024-10-10",
      start_time: "15:00:00",
      total_price: 10000
    } as import("@/types/domain").Booking

    const policy = calculateCancellationPolicy(booking)
    expect(policy.canCancel).toBe(true)
    expect(policy.refundType).toBe("forfeit")
    expect(policy.refundAmount).toBe(0)
  })

  it("should allow reschedule with more than 2 hours notice", () => {
    // Turno a las 15:00 ART. "Ahora" es 12:00 ART = 15:00 UTC (3 horas antes).
    vi.setSystemTime(new Date("2024-10-10T15:00:00Z"))

    const booking = {
      booking_date: "2024-10-10",
      start_time: "15:00:00"
    } as import("@/types/domain").Booking

    const reschedule = canReschedule(booking)
    expect(reschedule.allowed).toBe(true)
  })

  it("should deny reschedule with less than 2 hours notice", () => {
    // Turno a las 15:00 ART. "Ahora" es 13:30 ART = 16:30 UTC (1.5 horas antes).
    vi.setSystemTime(new Date("2024-10-10T16:30:00Z"))

    const booking = {
      booking_date: "2024-10-10",
      start_time: "15:00:00"
    } as import("@/types/domain").Booking

    const reschedule = canReschedule(booking)
    expect(reschedule.allowed).toBe(false)
  })
})
