"use client"

import { complexHref } from '@/lib/dashboard/venue-paths'
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { LocationPicker } from "@/components/dashboard/venue/location-picker"
import { VENUE_B2B_AGREEMENT, VENUE_B2B_AGREEMENT_TEXT } from "@/lib/legal/identity"
import { createVenueWithAgreement } from "./actions"
import { AlertCircle } from "lucide-react"

export default function NewVenuePage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [acceptedB2b, setAcceptedB2b] = useState(false)
  const [lat, setLat] = useState<number | undefined>(undefined)
  const [lng, setLng] = useState<number | undefined>(undefined)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!acceptedB2b) return
    setLoading(true)
    setErrorMsg(null)

    const formData = new FormData(e.currentTarget)
    if (lat !== undefined) formData.set("latitude", String(lat))
    if (lng !== undefined) formData.set("longitude", String(lng))
    formData.set("accepted_b2b", acceptedB2b ? "on" : "")

    const result = await createVenueWithAgreement(formData)
    if (result.ok) {
      router.push(complexHref(result.venueId))
      router.refresh()
    } else {
      setErrorMsg(result.error)
      setLoading(false)
    }
  }

  return (
    <div className="max-w-xl mx-auto py-10">
      <Card>
        <CardHeader>
          <CardTitle>Crear tu primer complejo</CardTitle>
          <CardDescription>Completá los datos básicos y aceptá el acuerdo comercial para empezar a gestionar tus canchas.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-400"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="space-y-2">
              <label htmlFor="name" className="text-sm font-medium leading-none">Nombre del Complejo</label>
              <input id="name" name="name" required placeholder="Ej: La Cantera Fútbol" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" />
            </div>

            <div className="space-y-2">
              <label htmlFor="address" className="text-sm font-medium leading-none">Dirección</label>
              <input id="address" name="address" required placeholder="Ej: Calle 50 1234" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" />
            </div>

            <div className="space-y-2">
              <label htmlFor="city" className="text-sm font-medium leading-none">Ciudad</label>
              <input id="city" name="city" required defaultValue="La Plata" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" />
            </div>

            <div className="space-y-2 pt-2">
              <div className="text-sm font-medium leading-none">Ubicación en el mapa</div>
              <p className="text-xs text-muted-foreground pb-2">Hacé clic o arrastrá el pin para marcar dónde queda tu predio.</p>
              <LocationPicker
                onChange={(newLat, newLng) => {
                  setLat(newLat)
                  setLng(newLng)
                }}
              />
            </div>

            <div className="space-y-3 pt-4 border-t border-border/50">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-medium">Acuerdo Comercial para Complejos ({VENUE_B2B_AGREEMENT.version})</div>
                <a
                  href="/acuerdo-complejos"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-medium text-primary underline underline-offset-4 hover:text-primary/80"
                >
                  Ver acuerdo completo
                </a>
              </div>
              <div
                aria-label="Texto del Acuerdo Comercial para Complejos"
                className="max-h-44 overflow-y-auto rounded-lg border border-border/60 bg-muted/30 p-3 text-xs text-muted-foreground whitespace-pre-line leading-relaxed"
              >
                {VENUE_B2B_AGREEMENT_TEXT}
              </div>

              <label className="flex items-start gap-2.5 text-xs text-muted-foreground cursor-pointer pt-1">
                <input
                  type="checkbox"
                  name="accepted_b2b"
                  className="mt-0.5 h-4 w-4 shrink-0 accent-primary cursor-pointer"
                  checked={acceptedB2b}
                  onChange={(e) => setAcceptedB2b(e.target.checked)}
                />
                <span>{VENUE_B2B_AGREEMENT.checkboxText}</span>
              </label>
            </div>

            <div className="pt-2">
              <Button type="submit" disabled={loading || !acceptedB2b} className="w-full">
                {loading ? "Creando..." : "Crear Complejo"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
