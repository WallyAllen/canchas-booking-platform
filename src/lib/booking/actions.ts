import { futureSlot } from "@/lib/booking/schedule"
import { createClient, createAdminClient } from "@/lib/supabase/server"
import { calculateCancellationPolicy, canReschedule } from "@/lib/booking/policy"
import { getVenueMpAccessToken } from "@/lib/mercadopago/oauth"
import { refundMercadoPagoPayment } from "@/lib/mercadopago/client"

export async function cancelBooking(bookingId: string, reason?: string) {
  const supabase = await createClient()

  // 1. Get user and booking
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("No autenticado")

  const { data: booking, error: getError } = await supabase.from("bookings")
    .select("*, profiles(*), courts(*, venues(*))")
    .eq("id", bookingId)
    .eq("user_id", user.id)
    .single()

  if (getError || !booking) throw new Error("Reserva no encontrada")
  if (booking.status === 'cancelled') throw new Error("La reserva ya está cancelada")

  // 2. Check cancellation policy
  const policy = calculateCancellationPolicy(booking)
  if (!policy.canCancel) {
    throw new Error(policy.reason)
  }

  // 3. Cancelar la reserva.
  //
  // Si corresponde devolución, la reserva queda marcada 'refunded' para que el
  // Complejo la vea como pendiente de devolver: la Seña se acreditó en su
  // cuenta, así que la devolución la ejecuta él (cláusula 6.4 de los Términos).
  // La Plataforma no mueve ese dinero, solo registra que corresponde.
  const debeDevolver = policy.refundType === 'refund' && policy.refundAmount > 0
  const cancelledAt = new Date().toISOString()
  const cancelledReason = reason?.trim() || null

  // Con el cliente admin, no el normal: el trigger `protect_booking_fields`
  // (017/014) prohíbe que un jugador cambie `payment_status` con su propio
  // cliente, y esta cancelación necesita marcarlo 'refunded' cuando corresponde
  // devolución. Sin esto, TODA cancelación con derecho a devolución fallaba con
  // "Error al cancelar la reserva" — la política de más valor legal del
  // paquete (cláusula 7.2) nunca había llegado a ejecutarse.
  //
  // Dos llamadas en vez de un spread condicional: el objeto que recibe .update()
  // tiene que ser un literal para que TypeScript infiera los tipos de la columna
  // enumerada; armarlo con spread lo ensancha a `string` y deja de compilar.
  const admin = createAdminClient()
  const { error: updateError } = debeDevolver
    ? await admin.from("bookings")
        .update({ status: 'cancelled', cancelled_at: cancelledAt, cancelled_reason: cancelledReason, payment_status: 'refunded' })
        .eq("id", bookingId)
    : await admin.from("bookings")
        .update({ status: 'cancelled', cancelled_at: cancelledAt, cancelled_reason: cancelledReason })
        .eq("id", bookingId)

  if (updateError) throw new Error("Error al cancelar la reserva")
  const { dispatchSlotReleaseEmails } = await import('@/lib/notifications/outbox')
  dispatchSlotReleaseEmails(booking.court_id)

  // 3b. Si corresponde devolución y el pago se procesó por Mercado Pago OAuth
  // del complejo, disparamos el reembolso automático en su cuenta de MP.
  // Si el complejo no tiene saldo disponible en ese instante, no bloqueamos la
  // cancelación: queda registrada como 'refunded' para que el complejo complete
  // el reintegro según el Acuerdo de Adhesión B2B.
  const venueId = booking.courts?.venues?.id ?? booking.courts?.venue_id
  if (debeDevolver && booking.mp_payment_id && venueId) {
    const venueAccessToken = await getVenueMpAccessToken(venueId)
    if (venueAccessToken) {
      await refundMercadoPagoPayment({
        bookingId,
        mpPaymentId: booking.mp_payment_id,
        accessToken: venueAccessToken,
      })
    }
  }

  // 4. Notificar
  //
  // Con `waitUntil` y no con `await`: desde que notify() dejó de esconderse en
  // un setTimeout, esperarla dejaría al usuario mirando el spinner mientras
  // responde Resend, y una caída del servicio haría colgar la cancelación.
  // waitUntil mantiene viva la función serverless hasta que el envío termine,
  // sin retrasar la respuesta.
  const { notify } = await import('@/lib/notifications')
  const { waitUntil } = await import('@vercel/functions')
  waitUntil(
    notify('booking_cancelled', {
      booking,
      user: booking.profiles,
      venue: booking.courts?.venues,
      refundAmount: policy.refundAmount || 0
    })
  )

  return { success: true, policy }
}

export async function rescheduleBooking(bookingId: string, newDate: string, newTime: string) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("No autenticado")

  const { data: booking, error: getError } = await supabase.from("bookings")
    .select("*")
    .eq("id", bookingId)
    .eq("user_id", user.id)
    .single()

  if (getError || !booking) throw new Error("Reserva no encontrada")

  const policy = canReschedule(booking)
  if (!policy.allowed) {
    throw new Error(policy.reason)
  }

  const {data: court} = await supabase.from("courts").select("venue_id").eq("id",booking.court_id).single()
  if (!court) throw new Error("Cancha no disponible")
  const {data: slots,error} = await supabase.rpc("get_schedule_slots",{p_venue_id:court.venue_id,p_date:newDate})
  if (error) throw new Error("No se pudo verificar la disponibilidad")
  const slot = slots?.find(s => s.court_id===booking.court_id && s.start_time.slice(0,5)===newTime && s.available && s.priced && futureSlot(s))
  if (!slot) throw new Error("El nuevo horario no está disponible")

  const admin = createAdminClient()
  const { data: moved,error: updateError } = await admin.from("bookings")
    .update({
      booking_date: newDate,
      start_time: newTime,
      end_time: slot.end_time,
      is_rescheduled: true
    })
    .eq("id", bookingId).eq("user_id", user.id).eq("status",booking.status).eq("booking_date",booking.booking_date).eq("start_time",booking.start_time).select("id").maybeSingle()

  if (!moved || updateError) throw new Error("Error al reprogramar la reserva")
  const { dispatchSlotReleaseEmails } = await import('@/lib/notifications/outbox')
  dispatchSlotReleaseEmails(booking.court_id)

  return { success: true }
}
