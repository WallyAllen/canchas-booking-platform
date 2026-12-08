import { futureSlot, clockRange } from "@/lib/booking/schedule"
import { resolvePrice } from "@/lib/booking/resolvePrice"
import { isIsoDate } from "@/lib/utils/dates"
import { dayOfWeekFromIsoDate } from "@/lib/utils/scheduleHours"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { BookingWizard } from "@/components/booking/booking-wizard"

export const dynamic = 'force-dynamic'

export default async function BookingPage({
  params,
  searchParams,
}: {
  params: { courtId: string }
  searchParams: { date?: string; time?: string }
}) {
  const supabase = await createClient()

  // 1. Check Auth
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    const query = new URLSearchParams({ date: searchParams.date ?? '', time: searchParams.time ?? '' })
    const next = encodeURIComponent(`/booking/${encodeURIComponent(params.courtId)}?${query.toString()}`)
    redirect(`/login?next=${next}`)
  }

  const { date, time } = searchParams
  if (!isIsoDate(date) || !time || !/^([01]\d|2[0-3]):[0-5]\d(:00)?$/.test(time)) {
    redirect("/search")
  }

  // 2. Obtener info de la cancha y el complejo
  const { data: court, error: courtError } = await (supabase.from("courts"))
    .select("*, venues(*)")
    .eq("id", params.courtId)
    .single()

  if (courtError || !court) {
    return (
      <div className="container py-20 text-center">
        <h2 className="text-2xl font-bold mb-4">Cancha no encontrada</h2>
        <a href="/search" className="text-primary hover:underline">Volver a buscar</a>
      </div>
    )
  }

  // 3. Obtener el precio para ese día y horario usando pricing_rules
  const timeStr = time.slice(0,5)
  const dayOfWeek = dayOfWeekFromIsoDate(date)
  const [rates, schedule] = await Promise.all([
    supabase.from("pricing_rules").select("*").eq("court_id",court.id).eq("day_of_week",dayOfWeek),
    supabase.rpc("get_schedule_slots",{p_venue_id:court.venue_id,p_date:date}),
  ])
  if (rates.error || schedule.error) throw new Error("No se pudo consultar la grilla de la cancha")
  const rules = rates.data ?? []
  const slot = schedule.data?.find(s => s.court_id === court.id && s.start_time.slice(0,5) === timeStr && s.priced && futureSlot(s))
  const price = resolvePrice(rules,court.id,dayOfWeek,timeStr)
  const isPromo = rules.some(r => r.is_promo_active && r.promo_price === price && r.start_time <= timeStr + ":00" && r.end_time > timeStr + ":00")

  // Sin regla de precio para ese día y horario no se inventa un monto: el
  // fallback anterior (`price = 15000`) mostraba un precio que nadie fijó y
  // de todos modos terminaba en 409 al pagar, porque createPendingBooking()
  // rechaza la reserva si no hay tarifa configurada.
  if (!price) {
    return (
      <div className="container max-w-2xl mx-auto py-20 text-center">
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-8">
          <span className="text-4xl mb-4 block">⏳</span>
          <h2 className="text-2xl font-bold mb-2">Turno sin tarifa configurada</h2>
          <p className="text-muted-foreground mb-6">Este horario todavía no tiene un precio cargado por el complejo. Escribile para coordinarlo.</p>
          <a href={`/venue/${court.venue_id}`} className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-8 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90">
            Ver otros horarios
          </a>
        </div>
      </div>
    )
  }

  // 4. Verificar disponibilidad (que no exista un booking pagado/confirmado/pendiente para ese slot)
  const { data: existingBookings } = await (supabase.from("bookings"))
    .select("*")
    .eq("court_id", court.id)
    .eq("booking_date", date)
    .eq("start_time", `${timeStr}:00`)
    .neq("status", "cancelled")

  let booking = existingBookings && existingBookings.length > 0 ? existingBookings[0] : null;
  const isAvailable = !booking || (booking.user_id === user.id && booking.payment_status === "pending");

  if (!slot || !isAvailable || (!booking && !slot.available)) {
    return (
      <div className="container max-w-2xl mx-auto py-20 text-center">
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-8">
          <span className="text-4xl mb-4 block">😔</span>
          <h2 className="text-2xl font-bold mb-2">Turno Ocupado</h2>
          <p className="text-muted-foreground mb-6">Alguien más reservó este turno hace unos instantes.</p>
          <a href={`/venue/${court.venue_id}`} className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-8 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90">
            Ver otros horarios
          </a>
        </div>
      </div>
    )
  }

  const requireDeposit = court.venues?.require_deposit ?? true
  const depositPercentage = court.venues?.deposit_percentage ?? 30
  const depositAmount = requireDeposit ? Math.ceil((price * depositPercentage) / 100) : 0

  if (!booking) {
    // 5. Generar un Booking temporal (Pending) para poder crear la preferencia de pago
    const { data: newBooking, error: insertError } = await (supabase.from("bookings"))
      .insert({
        user_id: user.id,
        court_id: court.id,
        booking_date: date,
        start_time: `${timeStr}:00`,
        end_time: slot.end_time,
        total_price: price,
        payment_status: "pending",
        status: "pending"
      })
      .select()
      .single()

    if (insertError) {
      console.error("Error creating temporary booking:", insertError)
      return (
        <div className="container py-20 text-center">
          <h2 className="text-2xl font-bold mb-4">Error al iniciar reserva</h2>
          <p className="text-muted-foreground mb-4">{["23P01","23505","23514"].includes(insertError.code) ? "El turno ya no está disponible. Elegí otro horario." : "Hubo un problema al procesar tu solicitud."}</p>
          <a href={`/venue/${court.venue_id}`} className="text-primary hover:underline">Volver al complejo</a>
        </div>
      )
    }
    booking = newBooking
  }

  const bookingData = {
    id: booking.id,
    courtId: court.id,
    courtName: court.name,
    venueName: court.venues.name,
    venueAddress: court.venues.address,
    venueCity: court.venues.city,
    date,
    time: timeStr,
    range: clockRange(timeStr,slot.end_time),
    duration: court.slot_duration_minutes,
    price,
    isPromo,
    requireDeposit,
    depositAmount,
    mpEnabled: Boolean(court.venues?.mp_enabled),
  }

  return (
    <div className="container max-w-3xl mx-auto px-4 py-8 md:py-12">
      <BookingWizard booking={bookingData} />
    </div>
  )
}
