"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent } from "@/components/ui/card"
import { Loader2, CheckCircle2 } from "lucide-react"
import { submitArrepentimiento } from "@/app/actions/service-requests"

export function ArrepentimientoForm() {
  const [email, setEmail] = useState("")
  const [message, setMessage] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [trackingCode, setTrackingCode] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)
    setError(null)
    try {
      const result = await submitArrepentimiento(email, message)
      if (!result.ok) {
        setError(result.error || "No se pudo procesar el pedido.")
        return
      }
      setTrackingCode(result.trackingCode || null)
    } finally {
      setIsSubmitting(false)
    }
  }

  if (trackingCode) {
    return (
      <Card className="border-primary/30">
        <CardContent className="pt-6 text-center space-y-3">
          <CheckCircle2 className="h-10 w-10 text-primary mx-auto" />
          <p className="font-semibold">Recibimos tu solicitud</p>
          <p className="text-sm text-muted-foreground">Tu código de identificación es:</p>
          <p className="font-mono text-lg font-bold tracking-widest">{trackingCode}</p>
          <p className="text-sm text-muted-foreground">
            Te lo enviamos también por correo. Nuestro equipo se va a contactar con vos para resolverlo.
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
        <Label htmlFor="arrepentimiento-email">Tu email</Label>
        <Input
          id="arrepentimiento-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="vos@ejemplo.com"
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="arrepentimiento-message">Contanos qué querés dejar sin efecto (opcional)</Label>
        <Textarea
          id="arrepentimiento-message"
          rows={4}
          value={message}
          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setMessage(e.target.value)}
          placeholder="Por ejemplo: la reserva del sábado 20/9 en Cancha X"
        />
      </div>
      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Enviar solicitud de arrepentimiento
      </Button>
    </form>
  )
}
