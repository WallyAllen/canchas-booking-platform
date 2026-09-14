"use client"

import { useState, useEffect, useMemo } from "react"
import { useRouter } from "next/navigation"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"
import { AlertCircle, CalendarClock, Loader2 } from "lucide-react"

interface RescheduleDialogProps {
  booking: import("@/types/domain").BookingWithDetails
  onSuccess?: () => void
}

/** Franja horaria ofrecida para elegir nuevo turno. Igual que en la grilla de disponibilidad. */
const HOURS = Array.from({ length: 24 }, (_, h) => h)

function getLocalDateString(date: Date) {
  const offset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offset).toISOString().slice(0, 10)
}

export function RescheduleDialog({ booking, onSuccess }: RescheduleDialogProps) {
  const router = useRouter()
  const supabase = createClient()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const now = new Date()
  const bookingDate = new Date(`${booking.booking_date}T${booking.start_time}-03:00`)
  const diffHours = (bookingDate.getTime() - now.getTime()) / (1000 * 60 * 60)
  // Si el complejo se suspendió después de la reserva, RLS oculta `courts`
  // entero (no solo `courts.venues`) para cualquiera que no sea el dueño o un
  // admin: sin venueId no hay contra qué chequear disponibilidad.
  const venueId = booking.courts?.venues?.id ?? null
  const canReschedule = diffHours >= 2 && venueId !== null

  const minDate = getLocalDateString(now)
  const [selectedDate, setSelectedDate] = useState(booking.booking_date)
  const [selectedHour, setSelectedHour] = useState<number | null>(null)
  const [occupiedHours, setOccupiedHours] = useState<Set<number>>(new Set())
  const [loadingSlots, setLoadingSlots] = useState(false)

  useEffect(() => {
    if (!open || !venueId) return
    let cancelled = false
    setLoadingSlots(true)
    setSelectedHour(null)

    const load = async () => {
      const { data, error: rpcError } = await supabase
        .rpc("get_venue_availability", { p_venue_id: venueId, p_date: selectedDate })
      if (cancelled) return

      if (rpcError) {
        console.error("Error cargando disponibilidad:", rpcError)
        setOccupiedHours(new Set())
      } else {
        const rows = (data || []) as { court_id: string, start_time: string }[]
        const occupied = new Set(
          rows
            .filter((row) => row.court_id === booking.court_id)
            .map((row) => parseInt(row.start_time.slice(0, 2), 10))
        )
        setOccupiedHours(occupied)
      }
      setLoadingSlots(false)
    }

    load()
    return () => { cancelled = true }
  }, [open, selectedDate, venueId, booking.court_id, supabase])

  const isToday = selectedDate === minDate

  const availableHours = useMemo(() => {
    const currentHour = new Date().getHours()
    return HOURS.filter((h) => {
      if (occupiedHours.has(h)) return false
      if (isToday && h <= currentHour) return false
      return true
    })
  }, [occupiedHours, isToday])

  const handleConfirm = async () => {
    if (selectedHour === null) return
    setLoading(true)
    setError(null)

    try {
      const newStartTime = `${selectedHour.toString().padStart(2, '0')}:00`
      const res = await fetch('/api/booking/reschedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId: booking.id, newDate: selectedDate, newStartTime })
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'No se pudo reprogramar la reserva')

      setOpen(false)
      if (onSuccess) onSuccess()
      else router.refresh()
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'No se pudo reprogramar la reserva.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <Button variant="outline" size="sm" className="h-8 text-xs">
          Reprogramar
        </Button>
      } />
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5" />
            Reprogramar Reserva
          </DialogTitle>
          <DialogDescription>
            Selecciona una nueva fecha y horario para tu partido.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4">
          {!canReschedule ? (
            <div className="bg-red-50 text-red-800 p-4 rounded-lg flex gap-3 text-sm border border-red-200">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <p>
                {venueId === null
                  ? "Este complejo no está disponible en este momento, así que no se puede reprogramar."
                  : "No podés reprogramar esta reserva porque falta menos de 2 horas para el partido."}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label htmlFor="reschedule-date" className="text-sm font-medium">Nueva fecha</label>
                <input
                  id="reschedule-date"
                  type="date"
                  min={minDate}
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
                />
              </div>

              <div>
                <p className="text-sm font-medium mb-2">Nuevo horario</p>
                {loadingSlots ? (
                  <div className="flex items-center justify-center py-6 text-muted-foreground">
                    <Loader2 className="h-5 w-5 animate-spin" />
                  </div>
                ) : availableHours.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No hay horarios libres ese día. Probá otra fecha.</p>
                ) : (
                  <div className="grid grid-cols-4 gap-2 max-h-48 overflow-y-auto">
                    {availableHours.map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setSelectedHour(h)}
                        className={`h-9 rounded-md border text-xs font-medium transition-colors ${
                          selectedHour === h
                            ? 'bg-primary border-primary text-primary-foreground'
                            : 'border-border/50 hover:bg-muted'
                        }`}
                      >
                        {h}:00
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {error && (
                <div className="flex items-start gap-2 p-3 bg-red-500/10 border border-red-500/20 text-red-600 rounded-md">
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                  <span className="text-sm">{error}</span>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={loading}>
            Cerrar
          </Button>
          {canReschedule && (
            <Button onClick={handleConfirm} disabled={selectedHour === null || loading}>
              {loading ? "Reprogramando..." : "Confirmar"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
