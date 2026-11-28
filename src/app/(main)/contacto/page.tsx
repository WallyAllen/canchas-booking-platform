import type { Metadata } from "next"
import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { LEGAL_IDENTITY } from "@/lib/legal/identity"
import { Mail, Clock, MapPin, Building2, ShieldAlert } from "lucide-react"

export const metadata: Metadata = {
  title: "Contacto y Atención al Usuario | El Potrero",
}

export default function ContactoPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 md:py-16 space-y-8">
      <div>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">Contacto y Atención al Usuario</h1>
        <p className="mt-2 text-muted-foreground">
          Canales de atención al consumidor e información legal conforme al art. 4 de la Ley 24.240 y al art. 6 de la Disposición 954/2025.
        </p>
      </div>

      <Card className="border-border/60">
        <CardContent className="p-6 space-y-5">
          <div className="flex items-start gap-3">
            <Clock className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Horario de atención al cliente</p>
              <p className="font-medium">{LEGAL_IDENTITY.horarioAtencion}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Plazo máximo de acuse de recibo: 48 horas hábiles · Respuesta de fondo: hasta 10 días hábiles.
              </p>
            </div>
          </div>

          <div className="h-px bg-border/50" />

          <div className="flex items-start gap-3">
            <Mail className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Correo de atención y consultas</p>
              <a href={`mailto:${LEGAL_IDENTITY.emailContacto}`} className="font-medium text-primary hover:underline">
                {LEGAL_IDENTITY.emailContacto}
              </a>
              <p className="text-xs text-muted-foreground mt-0.5">
                Privacidad y derechos Ley 25.326:{" "}
                <a href={`mailto:${LEGAL_IDENTITY.emailPrivacidad}`} className="underline hover:text-foreground">
                  {LEGAL_IDENTITY.emailPrivacidad}
                </a>
              </p>
            </div>
          </div>

          <div className="h-px bg-border/50" />

          <div className="flex items-start gap-3">
            <Building2 className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Titular de la Plataforma</p>
              <p className="font-medium">{LEGAL_IDENTITY.razonSocial}</p>
              <p className="text-sm text-muted-foreground">CUIT: {LEGAL_IDENTITY.cuit}</p>
            </div>
          </div>

          <div className="h-px bg-border/50" />

          <div className="flex items-start gap-3">
            <MapPin className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Domicilio legal</p>
              <p className="font-medium">{LEGAL_IDENTITY.domicilioLegal}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/60 bg-muted/20">
        <CardContent className="p-6 space-y-3">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <ShieldAlert className="h-4 w-4 text-primary" />
            Trámites rápidos sin registración previa (Disposición 954/2025)
          </div>
          <div className="flex flex-wrap gap-4 text-sm pt-1">
            <Link href="/arrepentimiento" className="text-primary underline underline-offset-4 hover:opacity-80">
              Botón de Arrepentimiento
            </Link>
            <span className="text-muted-foreground" aria-hidden="true">·</span>
            <Link href="/baja-de-servicio" className="text-primary underline underline-offset-4 hover:opacity-80">
              Botón de Baja de Servicio
            </Link>
            <span className="text-muted-foreground" aria-hidden="true">·</span>
            <Link href="/terminos" className="text-muted-foreground underline underline-offset-4 hover:text-foreground">
              Términos y Condiciones
            </Link>
            <span className="text-muted-foreground" aria-hidden="true">·</span>
            <Link href="/privacidad" className="text-muted-foreground underline underline-offset-4 hover:text-foreground">
              Política de Privacidad
            </Link>
          </div>
        </CardContent>
      </Card>
    </main>
  )
}
