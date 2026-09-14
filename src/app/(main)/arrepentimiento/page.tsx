import type { Metadata } from "next"
import { ArrepentimientoForm } from "@/components/legal/arrepentimiento-form"

export const metadata: Metadata = {
  title: "Botón de Arrepentimiento | El Potrero",
}

/**
 * Disposición 954/2025, arts. 1 y 5: acceso sin login ni trámite adicional,
 * y acuse de recibo con código de identificación por el mismo medio dentro
 * de las 24 horas — `submitArrepentimiento` lo manda al momento.
 */
export default function ArrepentimientoPage() {
  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <h1 className="text-3xl font-bold tracking-tight">Botón de Arrepentimiento</h1>
      <p className="mt-4 text-muted-foreground">
        Si te arrepentiste de una contratación reciente, contanos acá. No hace falta
        que inicies sesión ni que hagas ningún trámite adicional.
      </p>
      <div className="mt-8">
        <ArrepentimientoForm />
      </div>
    </main>
  )
}
