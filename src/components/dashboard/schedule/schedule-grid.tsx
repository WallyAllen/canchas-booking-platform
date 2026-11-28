import { isSlotOccupied } from "@/lib/utils/scheduleHours"
import { FreeSlotButton } from "@/components/dashboard/schedule/manual-booking-modal"

interface ScheduleGridCourt {
  id: string
  name: string
  type: string
}

interface ScheduleGridBooking {
  id: string
  court_id: string
  start_time: string
  status: string | null
  payment_status: string | null
  manual_client_name: string | null
  profiles: { full_name: string | null } | null
}

interface ScheduleGridProps {
  hours: number[]
  courts: ScheduleGridCourt[]
  bookings: ScheduleGridBooking[]
}

const hourLabel = (hour: number) => `${String(hour).padStart(2, "0")}:00`

/** Grilla del día: una fila por cancha y una columna por hora. */
export function ScheduleGrid({ hours, courts, bookings }: ScheduleGridProps) {
  const columns = { gridTemplateColumns: `repeat(${hours.length}, minmax(0, 1fr))` }

  return (
    <div className="overflow-x-auto">
      <div style={{ minWidth: Math.max(800, 150 + hours.length * 80) }}>
        {/* Header / Horas */}
        <div className="grid grid-cols-[150px_1fr] bg-muted/50 border-b">
          <div className="p-4 font-medium flex items-center justify-center border-r">Cancha</div>
          <div className="grid" style={columns}>
            {hours.map(hour => (
              <div key={hour} className="p-4 font-medium text-sm text-center border-r last:border-r-0">
                {hourLabel(hour)}
              </div>
            ))}
          </div>
        </div>

        {/* Filas / Canchas */}
        <div className="divide-y">
          {courts.map((court) => {
            const courtBookings = bookings.filter((b) => b.court_id === court.id)

            return (
              <div key={court.id} className="grid grid-cols-[150px_1fr] bg-card">
                <div className="p-4 font-medium border-r flex flex-col justify-center">
                  <span className="truncate">{court.name}</span>
                  <span className="text-xs text-muted-foreground capitalize">{court.type}</span>
                </div>
                <div className="grid relative" style={columns}>
                  {/* Celdas de fondo. B9: una libre abre la reserva manual con
                      cancha y hora cargadas; una ocupada no hace nada. */}
                  {hours.map(hour => isSlotOccupied(courtBookings, court.id, hour) ? (
                    <div key={hour} className="h-full min-h-[80px] border-r last:border-r-0 border-dashed" />
                  ) : (
                    <FreeSlotButton key={hour} courtId={court.id} courtName={court.name} hour={hour} />
                  ))}

                  {/* Bloques de reservas */}
                  {courtBookings.map((booking) => {
                    const index = hours.indexOf(parseInt(booking.start_time.split(':')[0], 10))
                    if (index === -1) return null // No pasa: calendarHours incluye la hora de cada reserva

                    const cancelled = booking.status === 'cancelled'
                    const statusColor = cancelled ? 'bg-red-100 text-red-800 border-red-200' :
                      booking.payment_status === 'paid' ? 'bg-green-100 text-green-800 border-green-200' :
                      'bg-blue-100 text-blue-800 border-blue-200'

                    return (
                      <div
                        key={booking.id}
                        // Una cancelada deja libre la celda: el clic pasa al botón de abajo.
                        className={`absolute top-2 bottom-2 rounded-md border p-2 text-xs overflow-hidden shadow-xs ${cancelled ? 'pointer-events-none' : ''} ${statusColor}`}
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
  )
}
