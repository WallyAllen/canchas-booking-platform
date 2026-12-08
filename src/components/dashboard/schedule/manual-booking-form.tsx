/* eslint-disable jsx-a11y/label-has-associated-control */
"use client"
import { useState } from "react"
import { resolvePrice, type PriceRule } from "@/lib/booking/resolvePrice"
import { dayOfWeekFromIsoDate } from "@/lib/utils/scheduleHours"
import { useScheduleSlots } from "@/hooks/useScheduleSlots"
import { clockRange } from "@/lib/booking/schedule"
import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/use-toast"
import { createManualBooking } from "@/app/dashboard/schedule/actions"

export interface ManualBookingCourt {
  id: string
  name: string
}

/** Cancha y hora con que abre el formulario, por ejemplo desde una celda del calendario. */
export interface ManualBookingPreset {
  courtId?: string
  date?: string
  time?: string
}

interface ManualBookingFormProps {
  courts: ManualBookingCourt[]
  pricingRules: PriceRule[]
  venueId: string
  currentDate: string
  preset: ManualBookingPreset
  onDone: () => void
}

const FIELD = "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"


/** Se monta de nuevo cada vez que se abre el modal, así arranca limpio. */
export function ManualBookingForm({ courts, pricingRules, currentDate, venueId, preset, onDone }: ManualBookingFormProps) {
  const [loading, setLoading] = useState(false)
  const [courtId, setCourtId] = useState(preset.courtId ?? courts[0]?.id ?? "")
  const [date, setDate] = useState(preset.date ?? currentDate)
  const [hour, setHour] = useState(preset.time ?? "")
  // null = mostrar el precio sugerido; un texto = lo que escribió el canchero.
  const [priceInput, setPriceInput] = useState<string | null>(null)

  const day = date ? dayOfWeekFromIsoDate(date) : null
  const {slots, loading: fetching, error} = useScheduleSlots(venueId,date)
  const times = slots.filter(s => s.court_id === courtId && s.available)
  const selected = times.find(s => s.start_time===hour) ?? times[0]
  const suggested = selected && day!==null ? resolvePrice(pricingRules,courtId,day,selected.start_time) : null
  const price = priceInput ?? (suggested === null ? "" : String(suggested))

  /** Al cambiar cancha, fecha u hora se vuelve a proponer el precio de la tarifa. */
  function changeSlot(update: () => void) {
    update()
    setPriceInput(null)
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    try {
      const result = await createManualBooking(new FormData(e.currentTarget))
      if ("error" in result) {
        toast({ title: "No se pudo guardar el turno", description: result.error, variant: "destructive" })
        return
      }
      toast({ title: "Turno cargado" })
      onDone()
    } catch (error: unknown) {
      console.error("ManualBookingForm:", error)
      toast({ title: "No se pudo guardar el turno", description: "Probá de nuevo en un momento.", variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <label className="text-sm font-medium leading-none">Cancha</label>
        <select name="court_id" required value={courtId} onChange={(e) => changeSlot(() => setCourtId(e.target.value))} className={FIELD}>
          {courts.map(c => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-sm font-medium leading-none">Fecha</label>
          <input name="date" type="date" required value={date} onChange={(e) => changeSlot(() => setDate(e.target.value))} className={FIELD} />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium leading-none">Horario</label>
          <select name="time" required aria-label="Horario" value={selected?.start_time ?? ""} onChange={(e) => changeSlot(() => setHour(e.target.value))} className={FIELD}>
            {!selected && <option value="">{fetching ? "Cargando…" : error ? "Error al cargar" : "Sin turnos libres"}</option>}
            {times.map(h => (
              <option key={h.start_time} value={h.start_time}>{clockRange(h.start_time,h.end_time)}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium leading-none">Nombre del Cliente (Opcional)</label>
        <input name="client_name" placeholder="Ej: Juan Pérez" className={FIELD} />
      </div>

      <div className="space-y-2">
        <label className="text-sm font-medium leading-none">Precio Acordado ($)</label>
        <input name="price" type="number" min={0} required value={price} onChange={(e) => setPriceInput(e.target.value)} className={FIELD} />
        <p className="text-xs text-muted-foreground">
          {suggested === null
            ? "Ese horario no tiene tarifa: cargá el precio a mano."
            : "Sugerido según la tarifa de la cancha. Podés cambiarlo."}
        </p>
      </div>

      <div className="pt-4">
        <Button type="submit" className="w-full" disabled={loading || !selected}>
          {loading ? "Guardando..." : "Confirmar Reserva"}
        </Button>
      </div>
    </form>
  )
}
