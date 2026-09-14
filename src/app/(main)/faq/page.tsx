import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Preguntas Frecuentes | El Potrero",
}

/**
 * Marcador de posición.
 *
 * El pie de página enlaza acá y hasta ahora la ruta no existía (404). Esta
 * página existe para que el enlace no rompa; el contenido se completa más
 * adelante.
 */
export default function FaqPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-16">
      <h1 className="text-3xl font-bold tracking-tight">Preguntas Frecuentes</h1>
      <p className="mt-4 text-muted-foreground">
        Estamos armando esta sección. Si tenés una duda puntual, escribinos
        desde la página de contacto.
      </p>
    </main>
  )
}
