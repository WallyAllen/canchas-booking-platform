"use client"
import { createContext, useCallback, useContext, useState, type ReactNode } from "react"
import { Plus } from "lucide-react"
import type { PriceRule } from "@/lib/booking/resolvePrice"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import {
  ManualBookingForm,
  type ManualBookingCourt,
  type ManualBookingPreset,
} from "@/components/dashboard/schedule/manual-booking-form"

type OpenManualBooking = (preset?: ManualBookingPreset) => void

const OpenManualBookingContext = createContext<OpenManualBooking | null>(null)

function useOpenManualBooking(): OpenManualBooking {
  const open = useContext(OpenManualBookingContext)
  if (!open) throw new Error("useOpenManualBooking va dentro de <ManualBookingProvider>")
  return open
}

interface ManualBookingProviderProps {
  courts: ManualBookingCourt[]
  pricingRules: PriceRule[]
  currentDate: string
  children: ReactNode
}

/**
 * Tiene el modal de reserva manual y deja abrirlo desde cualquier lugar del
 * calendario: el botón «Nuevo Turno» o una celda libre (B9).
 */
export function ManualBookingProvider({ courts, pricingRules, currentDate, children }: ManualBookingProviderProps) {
  const [state, setState] = useState({ open: false, preset: {} as ManualBookingPreset, session: 0 })

  const open = useCallback<OpenManualBooking>(
    (preset = {}) => setState((s) => ({ open: true, preset, session: s.session + 1 })),
    []
  )
  const close = () => setState((s) => ({ ...s, open: false }))

  return (
    <OpenManualBookingContext.Provider value={open}>
      {children}
      <Dialog open={state.open} onOpenChange={(next) => (next ? undefined : close())}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Nueva Reserva Manual</DialogTitle>
          </DialogHeader>
          {/* `key` remonta el formulario en cada apertura: arranca con la cancha y hora elegidas. */}
          <ManualBookingForm
            key={state.session}
            courts={courts}
            pricingRules={pricingRules}
            currentDate={currentDate}
            preset={state.preset}
            onDone={close}
          />
        </DialogContent>
      </Dialog>
    </OpenManualBookingContext.Provider>
  )
}

export function NewBookingButton() {
  const open = useOpenManualBooking()
  return (
    <Button className="ml-2" onClick={() => open()}>
      <Plus className="mr-2 h-4 w-4" /> Nuevo Turno
    </Button>
  )
}

/** Celda libre del calendario: un botón de verdad, con teclado y nombre accesible. */
export function FreeSlotButton({ courtId, courtName, hour }: { courtId: string; courtName: string; hour: number }) {
  const open = useOpenManualBooking()
  const label = `${String(hour).padStart(2, "0")}:00`
  return (
    <button
      type="button"
      aria-label={`Cargar turno en ${courtName} a las ${label}`}
      onClick={() => open({ courtId, hour })}
      className="h-full min-h-[80px] w-full border-r last:border-r-0 border-dashed hover:bg-muted/30 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    />
  )
}
