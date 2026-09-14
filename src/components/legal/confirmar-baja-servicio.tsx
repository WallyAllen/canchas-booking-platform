"use client"

import { useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Loader2, CheckCircle2, XCircle, AlertTriangle } from "lucide-react"
import { confirmBajaServicio } from "@/app/actions/service-requests"

export function ConfirmarBajaServicio({ token }: { token: string }) {
  const [isConfirming, setIsConfirming] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; error?: string } | null>(null)

  const handleConfirm = async () => {
    setIsConfirming(true)
    try {
      setResult(await confirmBajaServicio(token))
    } finally {
      setIsConfirming(false)
    }
  }

  if (result) {
    return result.ok ? (
      <>
        <CheckCircle2 className="h-12 w-12 text-primary mx-auto" />
        <h1 className="mt-4 text-2xl font-bold tracking-tight">Tu cuenta fue dada de baja</h1>
        <p className="mt-3 text-muted-foreground">
          Se eliminaron tu nombre, email, teléfono y foto. Ya no podés iniciar sesión con esa cuenta.
        </p>
      </>
    ) : (
      <>
        <XCircle className="h-12 w-12 text-destructive mx-auto" />
        <h1 className="mt-4 text-2xl font-bold tracking-tight">No se pudo confirmar la baja</h1>
        <p className="mt-3 text-muted-foreground">{result.error}</p>
      </>
    )
  }

  return (
    <>
      <AlertTriangle className="h-12 w-12 text-destructive mx-auto" />
      <h1 className="mt-4 text-2xl font-bold tracking-tight">Confirmar baja de cuenta</h1>
      <p className="mt-3 text-muted-foreground">
        Se van a eliminar tu nombre, email, teléfono y foto de forma permanente. Tus reservas y
        calificaciones ya hechas se conservan, sin tu nombre. Esta acción no se puede deshacer.
      </p>
      <Button
        variant="outline"
        onClick={handleConfirm}
        disabled={isConfirming}
        className="mt-6 text-destructive border-destructive/50 hover:bg-destructive hover:text-destructive-foreground"
      >
        {isConfirming && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Sí, dar de baja mi cuenta
      </Button>
    </>
  )
}

export function BajaServicioInvalidLink({ error }: { error: string }) {
  return (
    <>
      <XCircle className="h-12 w-12 text-destructive mx-auto" />
      <h1 className="mt-4 text-2xl font-bold tracking-tight">No se pudo confirmar la baja</h1>
      <p className="mt-3 text-muted-foreground">{error}</p>
      <Link href="/baja-de-servicio" className="mt-6 inline-block underline hover:text-foreground text-sm">
        Volver a pedir la baja
      </Link>
    </>
  )
}
