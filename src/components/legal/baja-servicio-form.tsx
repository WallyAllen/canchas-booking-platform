"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import { Loader2, Mail } from "lucide-react"
import { submitBajaServicio } from "@/app/actions/service-requests"

export function BajaServicioForm() {
  const [email, setEmail] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    setError(null)
    try {
      const result = await submitBajaServicio(email)
      if (!result.ok) {
        setError(result.error || "No se pudo procesar el pedido.")
        return
      }
      setSent(true)
    } finally {
      setIsSubmitting(false)
    }
  }

  if (sent) {
    return (
      <Card className="border-destructive/30">
        <CardContent className="pt-6 text-center space-y-3">
          <Mail className="h-10 w-10 text-destructive mx-auto" />
          <p className="font-semibold">Revisá tu correo</p>
          <p className="text-sm text-muted-foreground">
            Si ese email corresponde a una cuenta de El Potrero, te mandamos un link para confirmar la baja.
            Nadie puede dar de baja tu cuenta sin acceso a tu casilla de correo.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 rounded-md text-sm" aria-live="polite">
          {error}
        </div>
      )}
      <div className="grid gap-2">
        <Label htmlFor="baja-servicio-email">Email de tu cuenta</Label>
        <Input
          id="baja-servicio-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="vos@ejemplo.com"
        />
      </div>
      <Button type="submit" variant="outline" disabled={isSubmitting} className="w-full text-destructive border-destructive/50 hover:bg-destructive hover:text-destructive-foreground">
        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Pedir la baja de mi cuenta
      </Button>
    </form>
  )
}
