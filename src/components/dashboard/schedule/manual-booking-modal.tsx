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
  venueId: string
  currentDate: string
  children: ReactNode
}

/**
 * Tiene el modal de reserva manual y deja abrirlo desde cualquier lugar del
 * calendario: el botón «Nuevo Turno» o una celda libre (B9).
 */
export function ManualBookingProvider({ courts, pricingRules, currentDate, venueId, children }: ManualBookingProviderProps) {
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
            venueId={venueId}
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
export function FreeSlotButton({courtId,courtName,date,time,end}: {courtId:string;courtName:string;date:string;time:string;end:string}) {
  const open=useOpenManualBooking()
  return <button type="button" className="rounded border border-primary/40 px-2 py-1.5 text-sm text-primary hover:bg-primary/10"
    aria-label={`Cargar turno en ${courtName} el ${date} de ${time} a ${end}`}
    onClick={()=>open({courtId,date,time})}>{time.slice(0,5)}–{end.slice(0,5)}</button>
}
