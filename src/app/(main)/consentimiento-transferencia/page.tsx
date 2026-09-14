import type { Metadata } from "next"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { IntlTransferConsentForm } from "@/components/legal/intl-transfer-consent-form"

export const metadata: Metadata = {
  title: "Antes de continuar | El Potrero",
}

/**
 * A esta pantalla llega quien ya tiene cuenta pero nunca aceptó la
 * transferencia internacional de sus datos (cláusula 5.4): las cuentas
 * creadas antes de este flujo, o alguien a quien se le perdió la cookie en el
 * ida y vuelta del proveedor OAuth. `middleware.ts` es quien manda acá.
 */
export default async function ConsentimientoTransferenciaPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect_to?: string }>
}) {
  const { redirect_to } = await searchParams

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md items-center justify-center px-4 py-16">
      <Card className="w-full border-border bg-card/50 backdrop-blur-xs">
        <CardHeader className="space-y-2 text-center">
          <CardTitle className="text-2xl font-bold tracking-tight">Antes de seguir</CardTitle>
          <CardDescription>
            Actualizamos la Política de Privacidad para explicar, con el detalle que
            corresponde, que tus datos viajan a proveedores fuera de la Argentina.
            Necesitamos tu autorización expresa para seguir usando tu cuenta.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <IntlTransferConsentForm redirectTo={redirect_to || "/"} />
        </CardContent>
      </Card>
    </div>
  )
}
