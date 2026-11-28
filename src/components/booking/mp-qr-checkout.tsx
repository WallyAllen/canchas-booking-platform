"use client"

import { useEffect, useMemo } from "react"
import { useRouter } from "next/navigation"
import { createBrowserClient } from "@supabase/ssr"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { generateQrMatrix } from "@/lib/utils/qrcode"
import { ExternalLink, Loader2, QrCode, ShieldCheck } from "lucide-react"

interface MpQrCheckoutProps {
  bookingId: string
  courtId: string
  venueName: string
  amountToPay: number
  initPoint: string
  onBack: () => void
}

export function MpQrCheckout({
  bookingId,
  courtId,
  venueName,
  amountToPay,
  initPoint,
  onBack,
}: MpQrCheckoutProps) {
  const router = useRouter()

  const matrix = useMemo(() => {
    try {
      return generateQrMatrix(initPoint)
    } catch {
      return null
    }
  }, [initPoint])

  // Detecta automáticamente cuando el pago con QR se aprueba vía webhook
  useEffect(() => {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )

    const interval = setInterval(async () => {
      const { data } = await supabase
        .from("bookings")
        .select("status, payment_status")
        .eq("id", bookingId)
        .maybeSingle()

      if (data?.payment_status === "paid" || data?.status === "confirmed") {
        clearInterval(interval)
        router.push(`/booking/${courtId}/success?booking_id=${bookingId}`)
      }
    }, 3500)

    return () => clearInterval(interval)
  }, [bookingId, courtId, router])

  const margin = 3
  const viewBoxSize = matrix ? matrix.length + margin * 2 : 0

  return (
    <Card className="border-border/50 bg-card">
      <CardContent className="p-6 md:p-8 space-y-6 text-center">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary mb-2">
            <QrCode className="h-3.5 w-3.5" />
            Pago instantáneo a {venueName}
          </div>
          <h2 className="text-2xl font-bold">Escaneá el QR con Mercado Pago</h2>
          <p className="text-sm text-muted-foreground">
            El importe de la seña (<span className="font-semibold text-foreground">${amountToPay.toLocaleString("es-AR")}</span>) ya está cargado en el código.
          </p>
        </div>

        {matrix && (
          <div className="mx-auto w-60 h-60 rounded-2xl bg-white p-3 shadow-md border border-border/40 flex items-center justify-center">
            <svg
              viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
              className="w-full h-full"
              shapeRendering="crispEdges"
              role="img"
              aria-label={`Código QR de Mercado Pago para abonar $${amountToPay.toLocaleString("es-AR")} a ${venueName}`}
            >
              <rect width={viewBoxSize} height={viewBoxSize} fill="#ffffff" />
              {matrix.map((row, r) =>
                row.map((dark, c) =>
                  dark ? (
                    <rect
                      key={`${r}-${c}`}
                      x={c + margin}
                      y={r + margin}
                      width={1}
                      height={1}
                      fill="#000000"
                    />
                  ) : null
                )
              )}
            </svg>
          </div>
        )}

        <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
          <span>Esperando confirmación del pago... Esta pantalla avanza sola al pagar.</span>
        </div>

        <div className="space-y-3 pt-2">
          <Button
            render={
              <a
                href={initPoint}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Abrir pago en Mercado Pago"
              />
            }
            className="w-full h-12 text-base"
          >
            Abrir en Mercado Pago
            <ExternalLink className="h-4 w-4 ml-2" />
          </Button>
          <Button variant="outline" className="w-full" onClick={onBack}>
            Cambiar método de pago
          </Button>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground pt-1">
          <ShieldCheck className="h-4 w-4 text-primary" />
          <span>El pago se acredita directamente en la cuenta de {venueName}.</span>
        </div>
      </CardContent>
    </Card>
  )
}
