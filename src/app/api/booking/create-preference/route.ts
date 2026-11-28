import { NextResponse } from 'next/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { createPaymentPreference } from '@/lib/mercadopago/client'
import { getVenueMpAccessToken } from '@/lib/mercadopago/oauth'
import { createPendingBooking, BookingError } from '@/lib/booking/create-pending-booking'
import { checkRateLimit, identityFrom, rateLimitedResponse } from '@/lib/rate-limit'
import { CreatePendingBookingSchema, NonEmptyStringSchema } from '@/lib/utils/validators'

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const limit = await checkRateLimit({
      action: 'create-preference',
      identity: identityFrom(request, user.id),
      limit: 5,
      windowSeconds: 300
    })
    if (!limit.allowed) return rateLimitedResponse(limit.retryAfter)

    const body = await request.json()
    const parsed = CreatePendingBookingSchema.extend({ title: NonEmptyStringSchema }).safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Parámetros inválidos' },
        { status: 400 }
      )
    }
    const { title, courtId, date, time } = parsed.data

    // Antes de crear la reserva pendiente, verificamos que el complejo tenga
    // Mercado Pago vinculado (o exista token global de respaldo).
    const { data: courtRow } = await supabase
      .from('courts')
      .select('venue_id')
      .eq('id', courtId)
      .maybeSingle()

    if (!courtRow) {
      return NextResponse.json({ error: 'Cancha no encontrada' }, { status: 404 })
    }

    const venueAccessToken =
      (await getVenueMpAccessToken(courtRow.venue_id)) ||
      process.env.MERCADOPAGO_ACCESS_TOKEN ||
      null

    if (!venueAccessToken) {
      return NextResponse.json(
        { error: 'Este complejo todavía no vinculó Mercado Pago. Usá transferencia bancaria.' },
        { status: 503 }
      )
    }

    const result = await createPendingBooking({
      courtId,
      date,
      time,
      userId: user.id,
      depositMethod: 'mercadopago'
    })

    if (result.amountToPay === 0) {
      const adminSupabase = createAdminClient()
      await adminSupabase.from('bookings')
        .update({ status: 'confirmed', payment_status: 'paid' })
        .eq('id', result.bookingId)

      return NextResponse.json({
        preferenceId: null,
        bookingId: result.bookingId,
        initPoint: `/booking/${courtId}/success?booking_id=${result.bookingId}`
      })
    }

    const preference = await createPaymentPreference({
      title,
      price: result.amountToPay,
      bookingId: result.bookingId,
      courtId,
      venueId: result.venueId,
      accessToken: venueAccessToken,
    })

    return NextResponse.json({
      preferenceId: preference.id,
      bookingId: result.bookingId,
      initPoint: preference.init_point,
      amountToPay: result.amountToPay,
    })
  } catch (error: unknown) {
    if (error instanceof BookingError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.error('create-preference error:', error)
    return NextResponse.json({ error: 'No se pudo iniciar el pago. Intentá de nuevo.' }, { status: 500 })
  }
}
