import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { bookingStatusLabel } from "@/lib/booking/statusLabels"
import { todayArgentina } from "@/lib/utils/dates"
import { OverviewMetrics } from "@/components/dashboard/overview-metrics"
import { AlertCircle } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import Link from "next/link"

export const dynamic = 'force-dynamic'

export default async function DashboardOverview() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  // Obtener el venue del usuario
  const { data: venues } = await (supabase.from("venues"))
    .select("*, courts(*)")
    .eq("owner_id", user.id)

  const venue = venues && venues.length > 0 ? venues[0] : null

  if (!venue) {
    const desk = await supabase.rpc('front_desk_venues')
    if (desk.error) throw desk.error
    if (desk.data.length) redirect('/dashboard/mostrador')
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
        <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
          <AlertCircle className="h-8 w-8 text-primary" />
        </div>
        <h2 className="text-2xl font-bold mb-2">No tienes ningún complejo registrado</h2>
        <p className="text-muted-foreground mb-6 max-w-md">
          Para comenzar a gestionar tus canchas y recibir reservas, primero debes registrar tu complejo deportivo.
        </p>
        <Button render={
          <Link href="/dashboard/venue/new">
            Crear mi primer complejo
          </Link>
        } />
      </div>
    )
  }

  // Fetch reservas para métricas
  const { data: bookingsData } = await (supabase.from("bookings"))
    .select("*, courts!inner(venue_id)")
    .eq("courts.venue_id", venue.id)
    .order("created_at", { ascending: false })

  const bookings = bookingsData || []

  // Calcular métricas MVP (mockeadas con los datos)
  // B5: "hoy" en hora argentina; toISOString() daba el día siguiente desde las 21 h.
  const today = todayArgentina()
  const todayBookings = bookings.filter((b: import("@/types/domain").Booking) => b.booking_date === today && b.status !== 'cancelled')
  const [turns, month, daily] = await Promise.all([
    supabase.rpc('cash_turns', { p_venue: venue.id, p_day: today }),
    supabase.rpc('cash_activity_totals', { p_venue: venue.id, p_from: today.slice(0, 7) + '-01', p_to: today }),
    supabase.rpc('cash_activity_totals', { p_venue: venue.id, p_from: today, p_to: today }),
  ])
  for (const result of [turns, month, daily]) if (result.error) throw result.error
  const depositThisMonth = (month.data ?? []).filter((row) => row.kind === 'deposit').reduce((sum, row) => sum + row.amount, 0)
  const balanceToday = (turns.data ?? []).filter((row) => row.status !== 'no_show').reduce((sum, row) => sum + row.balance, 0)
  const collectedToday = (daily.data ?? []).filter((row) => ['balance', 'balance_reversal'].includes(row.kind))
    .reduce((sum, row) => sum + row.amount, 0)

  // Últimas 5 reservas
  const recentBookings = bookings.slice(0, 5)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Hola, {venue.name} 👋</h1>
        <p className="text-muted-foreground">Aquí está el resumen de tu complejo al día de hoy.</p>
      </div>

      <OverviewMetrics
        todayCount={todayBookings.length}
        totalCount={bookings.length}
        depositThisMonth={depositThisMonth}
        balanceToday={balanceToday}
        collectedToday={collectedToday}
        activeCourts={venue.courts?.filter((c: import("@/types/domain").Court) => c.is_active).length ?? 0}
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="col-span-4">
          <CardHeader>
            <CardTitle>Últimas Reservas</CardTitle>
          </CardHeader>
          <CardContent>
            {recentBookings.length > 0 ? (
              <div className="space-y-4">
                {recentBookings.map((b: import("@/types/domain").Booking) => (
                  <div key={b.id} className="flex items-center justify-between border-b pb-4 last:border-0 last:pb-0">
                    <div>
                      <p className="font-medium text-sm">Reserva #{b.id.substring(0, 6).toUpperCase()}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(`${b.booking_date}T${b.start_time}`).toLocaleString('es-AR', {
                          day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
                        })} hs
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium text-sm">${b.total_price.toLocaleString('es-AR')}</p>
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold
                        ${b.status === 'cancelled' ? 'bg-red-100 text-red-800' : 
                          b.status === 'confirmed' ? 'bg-green-100 text-green-800' : 
                          'bg-yellow-100 text-yellow-800'}`}>
                        {bookingStatusLabel(b.status)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-8">Aún no hay reservas registradas.</p>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-3">
          <CardHeader>
            <CardTitle>Accesos Rápidos</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button variant="outline" className="w-full justify-start" render={<Link href="/dashboard/schedule">🗓 Ver Calendario</Link>} />
            <Button variant="outline" className="w-full justify-start" render={<Link href="/dashboard/courts">🏟 Gestionar Canchas</Link>} />
            <Button variant="outline" className="w-full justify-start" render={<Link href="/dashboard/bookings">📋 Ver Todas las Reservas</Link>} />
            <Button variant="outline" className="w-full justify-start" render={<Link href="/dashboard/caja">Abrir caja</Link>} />
            <Button variant="outline" className="w-full justify-start" render={<Link href="/dashboard/venue">⚙️ Configurar Perfil</Link>} />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
