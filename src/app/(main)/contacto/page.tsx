import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Contacto | El Potrero",
}

/**
 * Marcador de posición.
 *
 * El pie de página enlaza acá y hasta ahora la ruta no existía (404). Los
 * datos de identidad (CUIT, domicilio) y el horario de atención al cliente
 * del art. 6 de la Disposición 954/2025 se agregan en la fase 4 del plan de
 * lanzamiento, una vez decididos. Esta página existe para que el enlace no
 * rompa, no para hacerle creer a nadie que esa información ya está publicada.
 */
export default function ContactoPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="text-3xl font-bold tracking-tight">Contacto</h1>
      <p className="mt-4 text-muted-foreground">
        Estamos completando los datos de contacto y el horario de atención.
        Mientras tanto, podés escribirnos desde tu perfil o por los canales
        habituales de la app.
      </p>
    </main>
  )
}
