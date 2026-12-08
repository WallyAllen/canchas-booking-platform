
"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { avisarPorChat, mensajeReservaConfirmada, mensajeTransferenciaRechazada } from "@/lib/notifications/in-app"
import { dispatchSlotReleaseEmails } from "@/lib/notifications/outbox"
import { hoursUntilBooking } from "@/lib/utils/dates"

async function assertOwnsBooking(
  supabase: Awaited<ReturnType<typeof createClient>>,
  bookingId: string,
  userId: string
) {
  const { data: booking } = await supabase.from("bookings")
    .select("status, booking_date, start_time, court_id, courts!inner(venues!inner(owner_id))")
    .eq("id", bookingId)
    .single()

  const ownerId = booking?.courts?.venues?.owner_id
  if (!booking || ownerId !== userId) {
    throw new Error("No autorizado")
  }
  return booking
}

export async function updateBookingStatus(bookingId: string, status: 'confirmed' | 'cancelled' | 'completed' | 'no_show') {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("No autenticado")

  const booking = await assertOwnsBooking(supabase, bookingId, user.id)
  if (status === 'no_show' && (
    !['confirmed', 'completed'].some((value) => value === booking.status) ||
    hoursUntilBooking(booking.booking_date, booking.start_time) > 0
  )) throw new Error("La reserva debe haber empezado para registrar una falta.")

  const { data, error } = await supabase.from("bookings")
    .update({ status: status })
    .eq("id", bookingId)
    .eq("status", booking.status)
    .select("id")
    .maybeSingle()

  if (error) {
    throw new Error(error.message)
  }
  if (!data) throw new Error("La reserva cambió. Actualizá la página.")
  if (status === 'cancelled') dispatchSlotReleaseEmails(booking.court_id)

  revalidatePath("/dashboard/bookings")
  revalidatePath("/dashboard/schedule")
  revalidatePath("/dashboard/clientes")
  revalidatePath("/dashboard/caja")
  revalidatePath("/dashboard/estadisticas")
}

/**
 * El complejo verificó el comprobante y da la seña por recibida.
 *
 * Marca pago y confirmación en una sola escritura: una reserva por
 * transferencia queda además en `status='pending'`, así que tocar solo
 * `payment_status` la dejaría pagada pero sin confirmar.
 */
export async function confirmTransferPayment(bookingId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("No autenticado")

  await assertOwnsBooking(supabase, bookingId, user.id)

  const { data: booking, error } = await supabase.from("bookings")
    .update({ payment_status: 'paid', status: 'confirmed' })
    .eq("id", bookingId)
    .eq("payment_status", "awaiting_verification")
    .neq("status", "cancelled")
    .select('user_id, booking_date, start_time, courts(venues(id, name, owner_id))')
    .single()

  if (error) {
    throw new Error(error.message)
  }

  // Avisarle al usuario que su transferencia fue verificada.
  //
  // Este es el único momento en que una reserva por transferencia queda
  // confirmada, y no notificaba nada: el usuario transfería, esperaba, y se
  // enteraba solo si volvía a entrar a "Mis Reservas".
  //
  // Va por el chat y no por mail a propósito: el comprobante lo subió por acá,
  // así que es donde está mirando, y no depende de configurar un proveedor de
  // correo ni de verificar un dominio para funcionar.
  if (booking) {
    await avisarPorChat(booking, mensajeReservaConfirmada(booking))
  }

  revalidatePath("/dashboard/bookings")
  revalidatePath("/dashboard/schedule")
  revalidatePath("/dashboard/caja")
  revalidatePath("/dashboard")
  revalidatePath("/bookings")
}

/**
 * El comprobante no era válido (o nunca llegó la plata): se cancela la reserva
 * y se liberan los créditos que estaban bloqueados para ella.
 */
export async function rejectTransferPayment(bookingId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("No autenticado")

  const ownedBooking = await assertOwnsBooking(supabase, bookingId, user.id)

  const { data: booking, error } = await supabase.from("bookings")
    .update({ status: 'cancelled', payment_status: 'pending', cancelled_at: new Date().toISOString() })
    .eq("id", bookingId)
    .eq("payment_status", "awaiting_verification")
    .neq("status", "cancelled")
    .select('user_id, booking_date, start_time, courts(venues(id, name, owner_id))')
    .single()

  if (error) {
    throw new Error(error.message)
  }

  // Un rechazo sin aviso es peor que una confirmación sin aviso: el usuario cree
  // que tiene el turno y se entera el día del partido.
  if (booking) {
    dispatchSlotReleaseEmails(ownedBooking.court_id)
    await avisarPorChat(booking, mensajeTransferenciaRechazada(booking))
  }

  revalidatePath("/dashboard/bookings")
  revalidatePath("/dashboard/schedule")
  revalidatePath("/bookings")
}
