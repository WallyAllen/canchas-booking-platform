
import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import Link from "next/link"
import { isIsoDate, todayArgentina } from "@/lib/utils/dates"
import { calendarHours } from "@/lib/utils/scheduleHours"
import { Card,} from "@/components/ui/card"

import { ScheduleNavigation } from "@/components/dashboard/schedule/schedule-navigation"
import { ManualBookingModal } from "@/components/dashboard/schedule/manual-booking-modal"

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
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Calendario</h1>
          <p className="text-muted-foreground">Gestiona la grilla horaria de tus canchas.</p>
        </div>
        <div className="flex items-center gap-2">
          <ScheduleNavigation currentDate={currentDate} />
          <ManualBookingModal courts={venue.courts} pricingRules={pricingRules} currentDate={currentDate} />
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
        <div className="overflow-x-auto">
          <div style={{ minWidth: Math.max(800, 150 + hours.length * 80) }}>
            {/* Header / Horas */}
            <div className="grid grid-cols-[150px_1fr] bg-muted/50 border-b">
              <div className="p-4 font-medium flex items-center justify-center border-r">
                Cancha
              </div>
              <div className="grid" style={{ gridTemplateColumns: `repeat(${hours.length}, minmax(0, 1fr))` }}>
                {hours.map(hour => (
                  <div key={hour} className="p-4 font-medium text-sm text-center border-r last:border-r-0">
                    {String(hour).padStart(2, "0")}:00
                  </div>
                ))}
              </div>
            </div>

            {/* Filas / Canchas */}
            <div className="divide-y">
              {venue.courts.map((court) => {
                const courtBookings = bookings.filter((b) => b.court_id === court.id)

                return (
                  <div key={court.id} className="grid grid-cols-[150px_1fr] bg-card">
                    <div className="p-4 font-medium border-r flex flex-col justify-center">
                      <span className="truncate">{court.name}</span>
                      <span className="text-xs text-muted-foreground capitalize">{court.type}</span>
                    </div>
                    <div className="grid relative" style={{ gridTemplateColumns: `repeat(${hours.length}, minmax(0, 1fr))` }}>
                      {/* Celdas de fondo */}
                      {hours.map(hour => (
                        <div key={hour} className="h-full min-h-[80px] border-r last:border-r-0 border-dashed hover:bg-muted/30 transition-colors cursor-pointer" />
                      ))}

                      {/* Bloques de reservas */}
                      {courtBookings.map((booking) => {
                        const startHour = parseInt(booking.start_time.split(':')[0])
                        const index = hours.indexOf(startHour)
                        if (index === -1) return null // No pasa: calendarHours incluye la hora de cada reserva

                        const statusColor = booking.status === 'cancelled' ? 'bg-red-100 text-red-800 border-red-200' :
                          booking.payment_status === 'paid' ? 'bg-green-100 text-green-800 border-green-200' :
                          'bg-blue-100 text-blue-800 border-blue-200'

                        return (
                          <div 
                            key={booking.id}
                            className={`absolute top-2 bottom-2 rounded-md border p-2 text-xs overflow-hidden cursor-pointer shadow-xs ${statusColor}`}
                            style={{ 
                              left: `calc(${(index / hours.length) * 100}% + 4px)`, 
                              width: `calc(${(1 / hours.length) * 100}% - 8px)`
                            }}
                          >
                            <div className="font-bold truncate">{booking.manual_client_name || booking.profiles?.full_name || 'Sin Nombre'}</div>
                            <div className="truncate">{booking.start_time.substring(0, 5)} hs</div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
        )}
      </Card>
    </div>
  )
}
