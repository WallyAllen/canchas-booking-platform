import type { Metadata } from "next"
import Link from "next/link"
import { previewBajaServicio } from "@/app/actions/service-requests"
import { ConfirmarBajaServicio, BajaServicioInvalidLink } from "@/components/legal/confirmar-baja-servicio"

export const metadata: Metadata = {
  title: "Confirmar baja de cuenta | El Potrero",
}

export const dynamic = "force-dynamic"

/**
 * A propósito, abrir este link NO ejecuta la baja: solo valida el token y
 * muestra un botón. Ejecutarla al cargar la página la dejaría a merced de
 * cualquier escáner de seguridad de correo que siga el link antes que la
 * persona — ver el comentario de `previewBajaServicio`.
 */
export default async function ConfirmarBajaDeServicioPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  const { token } = await searchParams
  const preview = token
    ? await previewBajaServicio(token)
    : { valid: false, error: "Falta el código de confirmación en el link." }

  return (
    <main className="mx-auto max-w-lg px-4 py-16 text-center">
      {preview.valid && token ? (
        <ConfirmarBajaServicio token={token} />
      ) : (
        <BajaServicioInvalidLink error={preview.error || "El link no es válido."} />
      )}
      <Link href="/" className="mt-6 block underline hover:text-foreground text-sm">
        Volver al inicio
      </Link>
    </main>
  )
}
