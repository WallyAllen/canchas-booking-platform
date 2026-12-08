import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { BookingsClient } from "@/components/dashboard/bookings/bookings-client"
import { hoursUntilBooking, todayArgentina } from "@/lib/utils/dates"

export const dynamic = 'force-dynamic'

export default async function VenueBookingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const { data: venuesData } = await supabase.from("venues")
    .select("*, courts(id, name)")
    .eq("owner_id", user.id)

  const venues = venuesData as unknown as Array<{ id: string; courts: Array<{ id: string; name: string }> }>
  const venue = venues?.[0]
  if (!venue) redirect("/dashboard")

  const courtIds = venue.courts.map((c: { id: string }) => c.id)

  const { data: bookingsData } = await supabase.from("bookings")
    .select("*, courts(name)")
    .in("court_id", courtIds)

  const bookingsRaw = bookingsData || []

  // Cláusula 4.1: al Complejo se le cede nombre y teléfono, nunca el correo.
  // Por eso el contacto no sale de un join a `profiles` sino de la vista 038,
  // que ya lo filtra por columna. No trae fila para reservas manuales ni
  // canceladas (por diseño: turno caído, contacto de baja).
  const bookingIds = bookingsRaw.map((b) => b.id)
  const { data: contactsData } = bookingIds.length
    ? await supabase.from("venue_booking_contacts")
        .select("booking_id, full_name, phone")
        .in("booking_id", bookingIds)
    : { data: [] }

  const contactsByBooking = new Map((contactsData || []).map((c) => [c.booking_id, c]))
  const bookings = bookingsRaw.map((b) => ({
    ...b,
    canRecordAbsence: ['confirmed', 'completed'].includes(b.status) && hoursUntilBooking(b.booking_date, b.start_time) <= 0,
    canCollect: ['confirmed', 'completed', 'no_show'].includes(b.status) && b.booking_date <= todayArgentina(),
    profiles: contactsByBooking.get(b.id)
      ? { full_name: contactsByBooking.get(b.id)!.full_name, phone: contactsByBooking.get(b.id)!.phone }
      : null,
  }))

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reservas</h1>
          <p className="text-muted-foreground">Gestión de reservas y horarios de tu complejo.</p>
        </div>
      </div>

      <BookingsClient initialBookings={bookings} venueId={venue.id} />
    </div>
  )
}
