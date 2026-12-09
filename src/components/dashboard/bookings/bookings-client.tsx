"use client"

import { complexHref } from '@/lib/dashboard/venue-paths'
import { useState, useMemo } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { BookingActions } from "@/components/dashboard/bookings/booking-actions"
import Link from "next/link"
import { ArrowUpDown } from "lucide-react"
import { bookingStatusLabel, paymentStatusLabel } from "@/lib/booking/statusLabels"

export interface Booking {
  id: string
  court_id: string
  booking_date: string
  start_time: string
  end_time: string
  total_price: number
  status: string
  payment_status: string
  manual_client_name?: string | null
  canRecordAbsence: boolean
  canCollect: boolean
  courts?: { name: string }
  // Sale de `venue_booking_contacts` (038), no de `profiles`: esa vista ya
  // proyecta solo full_name y phone — la cláusula 4.1 no cede el correo al
  // Complejo. Nulo cuando la reserva es manual o está cancelada (la vista no
  // las incluye), no solo cuando el jugador no completó el perfil.
  profiles?: { full_name: string | null; phone: string | null } | null
}

interface BookingsClientProps {initialBookings: Booking[]; venueId: string}

type SortKey = 'booking_date' | 'courts.name' | 'profiles.full_name' | 'status' | 'total_price'
type SortDirection = 'asc' | 'desc'

export function BookingsClient({ initialBookings, venueId }: BookingsClientProps) {
  const [sortConfig, setSortConfig] = useState<{ key: SortKey; direction: SortDirection }>({
    key: 'booking_date',
    direction: 'desc'
  })

  const handleSort = (key: SortKey) => {
    setSortConfig(current => ({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc'
    }))
  }

  const sortedBookings = useMemo(() => {
    return [...initialBookings].sort((a, b) => {
      let aValue: unknown = a[sortConfig.key as keyof Booking]
      let bValue: unknown = b[sortConfig.key as keyof Booking]

      if (sortConfig.key === 'courts.name') {
        aValue = a.courts?.name
        bValue = b.courts?.name
      } else if (sortConfig.key === 'profiles.full_name') {
        aValue = a.profiles?.full_name || ''
        bValue = b.profiles?.full_name || ''
      } else if (sortConfig.key === 'booking_date') {
        aValue = new Date(`${a.booking_date}T${a.start_time}`).getTime()
        bValue = new Date(`${b.booking_date}T${b.start_time}`).getTime()
      }

      if ((aValue as number | string) < (bValue as number | string)) return sortConfig.direction === 'asc' ? -1 : 1
      if ((aValue as number | string) > (bValue as number | string)) return sortConfig.direction === 'asc' ? 1 : -1
      return 0
    })
  }, [initialBookings, sortConfig])

  return (
    <div className="space-y-4">
      <Link href={complexHref(venueId, 'schedule')} className="inline-flex rounded-md border px-4 py-2 text-sm font-medium">Ver grilla de horarios</Link>

        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b">
                  <tr>
                    <th className="px-6 py-4 font-medium cursor-pointer hover:bg-muted" onClick={() => handleSort('booking_date')}>
                      <div className="flex items-center gap-1">Fecha y Hora <ArrowUpDown className="h-3 w-3" /></div>
                    </th>
                    <th className="px-6 py-4 font-medium cursor-pointer hover:bg-muted" onClick={() => handleSort('courts.name')}>
                      <div className="flex items-center gap-1">Cancha <ArrowUpDown className="h-3 w-3" /></div>
                    </th>
                    <th className="px-6 py-4 font-medium cursor-pointer hover:bg-muted" onClick={() => handleSort('profiles.full_name')}>
                      <div className="flex items-center gap-1">Cliente <ArrowUpDown className="h-3 w-3" /></div>
                    </th>
                    <th className="px-6 py-4 font-medium cursor-pointer hover:bg-muted" onClick={() => handleSort('status')}>
                      <div className="flex items-center gap-1">Estado <ArrowUpDown className="h-3 w-3" /></div>
                    </th>
                    <th className="px-6 py-4 font-medium cursor-pointer hover:bg-muted" onClick={() => handleSort('total_price')}>
                      <div className="flex items-center gap-1">Monto <ArrowUpDown className="h-3 w-3" /></div>
                    </th>
                    <th className="px-6 py-4 font-medium text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {sortedBookings.length > 0 ? sortedBookings.map((booking: Booking) => (
                    <tr key={booking.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-medium">{new Date(`${booking.booking_date}T12:00:00`).toLocaleDateString('es-AR')}</div>
                        <div className="text-muted-foreground">{booking.start_time.substring(0, 5)} hs</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {booking.courts?.name}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-medium">{booking.manual_client_name || booking.profiles?.full_name || 'Sin Nombre'}</div>
                        <div className="text-xs text-muted-foreground">{booking.profiles?.phone || 'Sin teléfono'}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Badge variant="outline" className={
                          booking.status === 'cancelled' ? 'border-red-500/20 text-red-600 dark:text-red-400 bg-red-500/10 font-bold' : 
                          booking.status === 'confirmed' ? 'border-green-500/20 text-green-600 dark:text-green-400 bg-green-500/10 font-bold' : 
                          'border-blue-500/20 text-blue-600 dark:text-blue-400 bg-blue-500/10 font-bold'
                        }>
                          {bookingStatusLabel(booking.status)}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-medium">${booking.total_price.toLocaleString('es-AR')}</div>
                        <div className="text-xs text-muted-foreground capitalize">
                          {paymentStatusLabel(booking.payment_status)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-muted-foreground">
                        <BookingActions bookingId={booking.id} date={booking.booking_date} status={booking.status}
                          paymentStatus={booking.payment_status} venueId={venueId}
                          canRecordAbsence={booking.canRecordAbsence} canCollect={booking.canCollect} />
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={6} className="px-6 py-8 text-center text-muted-foreground">
                        No hay reservas registradas.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
    </div>
  )
}
