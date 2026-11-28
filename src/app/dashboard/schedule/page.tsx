
import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import Link from "next/link"
import { isIsoDate, todayArgentina } from "@/lib/utils/dates"
import { calendarHours } from "@/lib/utils/scheduleHours"
import { Card,} from "@/components/ui/card"

import { ScheduleNavigation } from "@/components/dashboard/schedule/schedule-navigation"
import { ManualBookingProvider, NewBookingButton } from "@/components/dashboard/schedule/manual-booking-modal"
import { ScheduleGrid } from "@/components/dashboard/schedule/schedule-grid"

export const dynamic = 'force-dynamic'

export default async function SchedulePage({
  searchParams,
}: {
  searchParams: { date?: string }
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const { data: venues } = await supabase.from("venues")
    .select("*, courts(*)")
    .eq("owner_id", user.id)

  const venue = venues?.[0]
  if (!venue) redirect("/dashboard")

  // B5: "hoy" en hora argentina; toISOString() daba el día siguiente desde las 21 h.
  const currentDate = isIsoDate(searchParams.date) ? searchParams.date : todayArgentina()

  const courtIds = venue.courts.map((c) => c.id)

  // Fetch bookings for that date
  const { data: bookingsData } = await supabase.from("bookings")
    .select("*, courts(name)")
    .in("court_id", courtIds)
    .eq("booking_date", currentDate)

  // B1: las horas de la grilla salen de las tarifas, como en la grilla pública.
  // B3: el precio sugerido de la reserva manual sale de las mismas filas.
  const { data: rulesData } = await supabase.from("pricing_rules")
    .select("court_id, day_of_week, start_time, end_time, price, promo_price, is_promo_active")
    .in("court_id", courtIds)
  const pricingRules = rulesData || []

  const bookingsRaw = bookingsData || []

  // Cláusula 4.1: el nombre del jugador sale de la vista 038, no de un join
  // directo a `profiles`. Sin fila para reservas manuales (esas ya traen
  // `manual_client_name`) ni canceladas.
  const bookingIds = bookingsRaw.map((b) => b.id)
  const { data: contactsData } = bookingIds.length
    ? await supabase.from("venue_booking_contacts").select("booking_id, full_name").in("booking_id", bookingIds)
    : { data: [] }

  const nameByBooking = new Map((contactsData || []).map((c) => [c.booking_id, c.full_name]))
  const bookings = bookingsRaw.map((b) => ({
    ...b,
    profiles: nameByBooking.has(b.id) ? { full_name: nameByBooking.get(b.id) ?? null } : null,
  }))

  // Antes era 16 a 23 fijo y una reserva fuera de ese rango no se dibujaba.
  // Ahora son las horas con tarifa más las de cada reserva del día.
  const hours = calendarHours({
    rules: pricingRules,
    courtIds,
    date: currentDate,
    bookingStartTimes: bookings.map((b) => b.start_time),
  })

  return (
    <ManualBookingProvider courts={venue.courts} pricingRules={pricingRules} currentDate={currentDate}>
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Calendario</h1>
          <p className="text-muted-foreground">Gestiona la grilla horaria de tus canchas.</p>
        </div>
        <div className="flex items-center gap-2">
          <ScheduleNavigation currentDate={currentDate} />
          <NewBookingButton />
        </div>
      </div>

      <Card className="overflow-hidden">
        {hours.length === 0 ? (
          <div className="py-10 px-4 text-center">
            <p className="font-medium">No hay tarifas para este día</p>
            <p className="text-sm text-muted-foreground mt-1">
              La grilla muestra las horas que tienen tarifa. Cargalas en{" "}
              <Link href="/dashboard/courts" className="underline underline-offset-4">Canchas</Link>.
            </p>
          </div>
        ) : (
        <ScheduleGrid hours={hours} courts={venue.courts} bookings={bookings} />
        )}
      </Card>
    </div>
    </ManualBookingProvider>
  )
}
