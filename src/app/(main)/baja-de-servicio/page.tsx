import type { Metadata } from "next"
import Link from "next/link"
import { BajaServicioForm } from "@/components/legal/baja-servicio-form"

export const metadata: Metadata = {
  title: "Botón de Baja de Servicio | El Potrero",
}

/**
 * Disposición 954/2025, art. 4: acceso sin login. Si ya iniciaste sesión, el
 * camino directo es el perfil (`/profile`), que no necesita el paso de
 * confirmar por correo porque la sesión ya prueba quién sos.
 */
export default function BajaDeServicioPage() {
  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <h1 className="text-3xl font-bold tracking-tight">Botón de Baja de Servicio</h1>
      <p className="mt-4 text-muted-foreground">
        Dar de baja tu cuenta de El Potrero de forma permanente. No hace falta que
        inicies sesión: te vamos a pedir que confirmes por correo para probar que sos vos.
      </p>
      <p className="mt-2 text-sm text-muted-foreground">
        ¿Ya tenés la sesión iniciada? Es más directo desde{" "}
        <Link href="/profile" className="underline hover:text-foreground">tu perfil</Link>.
      </p>
      <div className="mt-8">
        <BajaServicioForm />
      </div>
    </main>
  )
}
