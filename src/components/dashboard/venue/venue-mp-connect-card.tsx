"use client"

import { complexHref } from '@/lib/dashboard/venue-paths'
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { CardContent } from "@/components/ui/card"
import { useToast } from "@/components/ui/use-toast"
import { disconnectVenueMercadoPago } from "@/app/dashboard/venue/actions"
import { CheckCircle2, QrCode, ExternalLink, Unlink, AlertCircle } from "lucide-react"

interface VenueMpConnectCardProps {
  venueId: string
  mpEnabled: boolean
  mpStatus?: string | null
  mpError?: string | null
}

const ERROR_MESSAGES: Record<string, string> = {
  cancelled: "Cancelaste la autorización en Mercado Pago.",
  invalid_state: "La sesión de vinculación expiró. Intentá de nuevo.",
  token_exchange_failed: "Mercado Pago rechazó la vinculación. Revisá tus credenciales.",
  not_configured: "Faltan configurar MP_CLIENT_ID y MP_CLIENT_SECRET en el servidor.",
  forbidden: "No tenés permisos sobre este complejo.",
}

export function VenueMpConnectCard({
  venueId,
  mpEnabled,
  mpStatus,
  mpError,
}: VenueMpConnectCardProps) {
  const [disconnecting, setDisconnecting] = useState(false)
  const router = useRouter()
  const { toast } = useToast()

  const handleDisconnect = async () => {
    setDisconnecting(true)
    try {
      await disconnectVenueMercadoPago(venueId)
      toast({
        title: "Mercado Pago desvinculado",
        description: "Tus turnos ahora se cobrarán únicamente por transferencia bancaria.",
      })
      router.replace(complexHref(venueId, "venue"))
      router.refresh()
    } catch (err: unknown) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "No se pudo desvincular",
        variant: "destructive",
      })
    } finally {
      setDisconnecting(false)
    }
  }

  return (
    <CardContent className="space-y-4">
      {mpStatus === "connected" && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-primary/40 bg-primary/10 p-3 text-sm text-foreground"
        >
          <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
          <span>¡Tu cuenta de Mercado Pago quedó vinculada! Tus jugadores ya pueden pagar con QR dinámico.</span>
        </div>
      )}

      {mpError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-400"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{ERROR_MESSAGES[mpError] ?? "No se pudo vincular tu cuenta de Mercado Pago."}</span>
        </div>
      )}

      {mpEnabled ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-primary/30 bg-primary/5 p-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-semibold text-primary">
              <CheckCircle2 className="h-5 w-5" />
              Cuenta de Mercado Pago vinculada
            </div>
            <p className="text-sm text-muted-foreground">
              Cada reserva genera un QR único con el monto exacto de la seña. El dinero ingresa directo a tu Mercado Pago y el turno se confirma automáticamente.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={handleDisconnect}
            disabled={disconnecting}
            className="shrink-0"
          >
            <Unlink className="h-4 w-4 mr-2" />
            {disconnecting ? "Desvinculando..." : "Desvincular"}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-border/60 bg-muted/20 p-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-semibold">
              <QrCode className="h-5 w-5 text-primary" />
              Cobrá señas con QR dinámico de Mercado Pago
            </div>
            <p className="text-sm text-muted-foreground">
              Vinculá tu cuenta de Mercado Pago para que los jugadores escaneen el QR con el importe ya cargado y la reserva se confirme sola al instante, sin revisar comprobantes.
            </p>
          </div>
          <Button
            render={
              <a
                href={`/api/mercadopago/oauth/authorize?venueId=${venueId}`}
                aria-label="Conectar cuenta de Mercado Pago"
              />
            }
            className="shrink-0"
          >
            Conectar Mercado Pago
            <ExternalLink className="h-4 w-4 ml-2" />
          </Button>
        </div>
      )}
    </CardContent>
  )
}
