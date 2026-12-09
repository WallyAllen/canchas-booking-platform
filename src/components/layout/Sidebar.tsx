"use client"

import Link from "next/link"
import { useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"
import { complexHref, complexSection, dashboardLocation, LAST_COMPLEX, type DashboardSection } from "@/lib/dashboard/venue-paths"
import { cn } from "@/lib/utils"
import { 
  LayoutDashboard, 
  MapPin, 
  CalendarDays, 
  Calendar, 
  Star, 
  Settings,
  MessageCircle,
  Wallet,
  Users,
  BarChart3,
  Store,
} from "lucide-react"

const sidebarItems = [
  { name: "Resumen", section: "", icon: LayoutDashboard },
  { name: "Mis Canchas", section: "courts", icon: MapPin },
  { name: "Reservas", section: "bookings", icon: CalendarDays },
  { name: "Calendario", section: "schedule", icon: Calendar },
  { name: "Mostrador", section: "mostrador", icon: Store },
  { name: "Caja", section: "caja", icon: Wallet },
  { name: "Clientes", section: "clientes", icon: Users },
  { name: "Estadísticas", section: "estadisticas", icon: BarChart3 },
  { name: "Mensajes", section: "inbox", icon: MessageCircle },
  { name: "Reseñas", section: "reviews", icon: Star },
  { name: "Perfil del Predio", section: "venue", icon: Settings },
] satisfies { name: string; section: DashboardSection; icon: typeof LayoutDashboard }[]

const frequentSections: readonly DashboardSection[] = ['mostrador', 'schedule', 'bookings', 'caja']

export function Sidebar({ venues }: { venues: { id: string; name: string; is_owner: boolean }[] }) {
  const pathname = usePathname()
  const router = useRouter()
  const location = dashboardLocation(pathname)
  const venue = venues.find(item => item.id === location?.id)
  const venueId = venue?.id

  useEffect(() => {
    if (venueId) document.cookie = `${LAST_COMPLEX}=${encodeURIComponent(venueId)}; Path=/dashboard; Max-Age=31536000; SameSite=Lax${window.location.protocol === "https:" ? "; Secure" : ""}`
  }, [venueId])

  function switchVenue(id: string) {
    const target = venues.find(item => item.id === id)
    if (target) router.push(complexHref(target.id, complexSection(location?.section ?? '', target.is_owner)))
  }

  return (
    <nav className="flex flex-col gap-2 p-4 md:w-64 border-r min-h-[calc(100vh-4rem)] bg-muted/20">
      <div className="mb-4 px-2">
        <h2 className="text-lg font-semibold tracking-tight">Panel de Cancha</h2>
        {!venue && pathname !== '/dashboard' && <Link className="text-sm underline" href="/dashboard">Volver al panel</Link>}
        {venues.length > 1 ? (
          <label className="mt-3 grid gap-1 text-sm">
            Complejo activo
            <select className="w-full rounded-md border bg-background p-2" value={venueId ?? ''} onChange={e => switchVenue(e.target.value)}>
              <option value="" disabled>Elegí un complejo</option>
              {venues.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
        ) : venue && <p className="text-sm text-muted-foreground">{venue.name}</p>}
        {venues.some(item => item.is_owner) && <Link className="mt-2 inline-block text-sm underline" href="/dashboard/venue/new">Agregar complejo</Link>}
      </div>
      {venue && sidebarItems.filter((item) => venue.is_owner || item.section === 'mostrador').map((item) => {
        const Icon = item.icon
        const href = complexHref(venue.id, item.section)
        const isActive = pathname === href
        
        return (
          <Link
            key={item.section}
            href={href}
            prefetch={!isActive && frequentSections.includes(item.section) ? undefined : false}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 transition-all hover:text-primary",
              isActive ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted"
            )}
          >
            <Icon className="h-4 w-4" />
            <span className="text-sm font-medium">{item.name}</span>
          </Link>
        )
      })}
    </nav>
  )
}
