import { NextResponse } from 'next/server'
import { rescheduleBooking } from '@/lib/booking/actions'
import { createClient } from '@/lib/supabase/server'
import { checkRateLimit, identityFrom, rateLimitedResponse } from '@/lib/rate-limit'
import { RescheduleBookingSchema } from '@/lib/utils/validators'

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    // Mismo límite que cancelar: reprogramar es legítimo y ocasional, no algo
    // que un usuario haga en bucle.
    const limit = await checkRateLimit({
      action: 'reschedule-booking',
      identity: identityFrom(request, user?.id),
      limit: 10,
      windowSeconds: 300
    })
    if (!limit.allowed) return rateLimitedResponse(limit.retryAfter)

    const parsed = RescheduleBookingSchema.safeParse(await request.json())
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Parámetros inválidos' },
        { status: 400 }
      )
    }
    const { bookingId, newDate, newStartTime } = parsed.data

    const result = await rescheduleBooking(bookingId, newDate, newStartTime)

    return NextResponse.json(result)
  } catch (error: unknown) {
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    console.error('Error inesperado reprogramando la reserva:', error)
    return NextResponse.json({ error: 'No se pudo reprogramar la reserva.' }, { status: 500 })
  }
}
