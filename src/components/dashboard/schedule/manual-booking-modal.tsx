/* eslint-disable jsx-a11y/label-has-associated-control */
"use client"
import { useState } from "react"
import { Plus } from "lucide-react"
import { resolvePrice, type PriceRule } from "@/lib/booking/resolvePrice"
import { ALL_HOURS, dayOfWeekFromIsoDate, tariffHours } from "@/lib/utils/scheduleHours"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/use-toast"
import { createManualBooking } from "@/app/dashboard/schedule/actions"

interface Court {
  id: string
  name: string
  type: string
}

interface ManualBookingModalProps {
  courts: Court[]
  pricingRules: PriceRule[]
  currentDate: string
}

const FIELD = "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
const toTime = (hour: number) => `${String(hour).padStart(2, "0")}:00:00`

export function ManualBookingModal({ courts, pricingRules, currentDate }: ManualBookingModalProps) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [courtId, setCourtId] = useState(courts[0]?.id ?? "")
  const [date, setDate] = useState(currentDate)
  const [hour, setHour] = useState<number | null>(null)
  // null = mostrar el precio sugerido; un texto = lo que escribió el canchero.
  const [priceInput, setPriceInput] = useState<string | null>(null)

  // Horas con tarifa para esa cancha y ese día. Sin tarifa se ofrecen las 24:
  // el canchero puede cargar un turno igual.
  const day = date ? dayOfWeekFromIsoDate(date) : null
  const courtHours = day === null ? [] : tariffHours(pricingRules, [courtId], day)
  const hours = courtHours.length > 0 ? courtHours : ALL_HOURS
  const selectedHour = hour !== null && hours.includes(hour) ? hour : hours[0]

  const suggested = day === null ? null : resolvePrice(pricingRules, courtId, day, toTime(selectedHour))
  const price = priceInput ?? (suggested === null ? "" : String(suggested))

  /** Al cambiar cancha, fecha u hora se vuelve a proponer el precio de la tarifa. */
  function changeSlot(update: () => void) {
    update()
    setPriceInput(null)
  }

  function handleOpenChange(next: boolean) {
    // El modal sobrevive al cambiar de día en el calendario: arranca en el día que se está viendo.
    if (next) {
      setDate(currentDate)
      setCourtId(courts[0]?.id ?? "")
      setHour(null)
      setPriceInput(null)
    }
    setOpen(next)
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
      setOpen(false)
    } catch (error: unknown) {
      console.error("ManualBookingModal:", error)
      toast({ title: "No se pudo guardar el turno", description: "Probá de nuevo en un momento.", variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={
        <Button className="ml-2">
          <Plus className="mr-2 h-4 w-4" /> Nuevo Turno
        </Button>
      } />
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Nueva Reserva Manual</DialogTitle>
        </DialogHeader>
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
              <select name="time" required value={toTime(selectedHour)} onChange={(e) => changeSlot(() => setHour(parseInt(e.target.value, 10)))} className={FIELD}>
                {hours.map(h => (
                  <option key={h} value={toTime(h)}>{toTime(h).slice(0, 5)} hs</option>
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
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Guardando..." : "Confirmar Reserva"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
