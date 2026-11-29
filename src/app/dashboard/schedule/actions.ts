"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { slotEndTime } from "@/lib/booking/slotEndTime"
import { isIsoDate } from "@/lib/utils/dates"

export type ManualBookingResult = { ok: true } | { error: string }

const TIME = /^\d{2}:\d{2}(:\d{2})?$/

/**
 * Carga un turno tomado por teléfono o en el mostrador.
 *
 * Devuelve `{ error }` en vez de tirar: en producción Next.js reemplaza el
 * mensaje de una excepción de server action por uno genérico, y el canchero no
 * se enteraba de por qué no se guardó.
 */
export async function createManualBooking(formData: FormData): Promise<ManualBookingResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: "Tu sesión expiró. Volvé a ingresar." }

  const courtId = String(formData.get("court_id") ?? "")
  const date = String(formData.get("date") ?? "")
  const time = String(formData.get("time") ?? "")
  const clientName = String(formData.get("client_name") ?? "").trim()
  const price = Number(formData.get("price"))

  if (!courtId || !isIsoDate(date) || !TIME.test(time)) {
    return { error: "Faltan la cancha, la fecha o el horario." }
  }
  if (!Number.isFinite(price) || price < 0) {
    return { error: "El precio tiene que ser un número mayor o igual a 0." }
  }

  // La cancha tiene que ser de un complejo del usuario. La duración sale de la
  // base, no del formulario.
  const { data: court } = await supabase.from("courts")
    .select("venue_id, slot_duration_minutes, venues!inner(owner_id)")
    .eq("id", courtId)
    .single()

  if (!court || court.venues.owner_id !== user.id) {
    return { error: "No podés cargar turnos en esa cancha." }
  }

  // B3: antes el fin era "23:59:00" fijo.
  const endTime = slotEndTime(time, court.slot_duration_minutes)
  if (!endTime) {
    return {
      error: `Un turno de ${court.slot_duration_minutes} minutos a las ${time.slice(0, 5)} termina después de medianoche. Por ahora no se puede cargar.`,
    }
  }

  // `user_id` es obligatorio: se guarda el dueño y el nombre del cliente va aparte.
  const { error } = await supabase.from("bookings").insert({
    user_id: user.id,
    court_id: courtId,
    booking_date: date,
    start_time: time,
    end_time: endTime,
    total_price: price,
    deposit_amount: 0,
    deposit_method: "cash",
    payment_status: "pending",
    status: "confirmed",
    source: "manual",
    manual_client_name: clientName || null,
  })

  if (error) {
    if (error.code === "23505") return { error: "Ese horario ya está reservado en esa cancha." }
    console.error("createManualBooking:", error)
    return { error: "No se pudo guardar la reserva. Probá de nuevo." }
  }

  revalidatePath("/dashboard/schedule")
  return { ok: true }
}
