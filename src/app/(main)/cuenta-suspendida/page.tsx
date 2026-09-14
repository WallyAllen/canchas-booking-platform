import type { Metadata } from "next"
import { ShieldAlert } from "lucide-react"

export const metadata: Metadata = {
  title: "Cuenta suspendida | El Potrero",
}

/**
 * Destino del gate de `is_banned` en middleware.ts (044). No tiene botón de
 * "volver": un usuario baneado no tiene a dónde volver dentro de la app.
 */
export default function CuentaSuspendidaPage() {
  return (
    <main className="mx-auto max-w-lg px-4 py-16 text-center">
      <ShieldAlert className="mx-auto h-10 w-10 text-destructive" />
      <h1 className="mt-4 text-3xl font-bold tracking-tight">Tu cuenta está suspendida</h1>
      <p className="mt-4 text-muted-foreground">
        Un administrador de la plataforma suspendió el acceso a esta cuenta. Las reservas ya
        confirmadas no se cancelan por esto. Si creés que se trata de un error, contactanos
        por los medios publicados en la página de contacto.
      </p>
    </main>
  )
}
