import type { Metadata } from "next"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { HelpCircle, ShieldCheck, Building2 } from "lucide-react"

export const metadata: Metadata = {
  title: "Preguntas Frecuentes | El Potrero",
  description:
    "Respuestas sobre reservas de canchas, pago de señas por QR de Mercado Pago o transferencia, cancelaciones y gestión para complejos deportivos en La Plata.",
}

const FAQS_JUGADORES = [
  {
    question: "¿Cómo funciona la reserva y la seña del 30%?",
    answer:
      "Elegís el complejo, la cancha, el día y el horario disponible. Para confirmar el turno abonás una seña confirmatoria del 30% del valor total del turno. El 70% restante lo abonás presencialmente en el complejo el día del partido.",
  },
  {
    question: "¿Cómo se paga la seña?",
    answer:
      "Según las opciones habilitadas por cada complejo, podés abonar escaneando el código QR dinámico de Mercado Pago (la reserva se confirma en el acto automáticamente) o mediante transferencia bancaria al CBU/Alias del complejo informando el pago en la plataforma.",
  },
  {
    question: "¿A quién va el dinero de la seña?",
    answer:
      "El 100% de la seña ingresa directamente en la cuenta de Mercado Pago o cuenta bancaria del complejo deportivo donde reservás. El Potrero no retiene ni intermedia fondos de los jugadores.",
  },
  {
    question: "¿Qué pasa si necesito cancelar mi turno?",
    answer:
      "Si cancelás con más de 6 horas de anticipación al inicio del turno, corresponde el reintegro del 100% de la seña en dinero por el mismo medio de pago utilizado. Si cancelás con menos de 6 horas de anticipación o no te presentás (no-show), la seña queda retenida por el complejo en concepto de reserva de disponibilidad.",
  },
  {
    question: "¿Puedo reprogramar mi reserva?",
    answer:
      "Sí. Podés reprogramar tu reserva sin costo hasta 2 horas antes del horario de inicio desde la sección «Mis Reservas», sujeto a la disponibilidad de turnos del complejo.",
  },
  {
    question: "¿Qué ocurre si llueve?",
    answer:
      "En canchas descubiertas o semidescubiertas, si las condiciones climáticas impiden jugar, el complejo ofrecerá reprogramar el turno sin cargo o reintegrar el 100% de la seña abonada.",
  },
]

const FAQS_COMPLEJOS = [
  {
    question: "¿Cómo sumo mi complejo deportivo a El Potrero?",
    answer:
      "Iniciá sesión, hacé clic en «¿Tenés un predio? Empezá a gestionar gratis» o ingresá al Panel de Complejo, aceptá el Acuerdo de Adhesión B2B y cargá los datos y canchas de tu predio en pocos minutos.",
  },
  {
    question: "¿Cómo recibo los pagos por QR de Mercado Pago en mi propia cuenta?",
    answer:
      "Desde «Mi Complejo» podés vincular tu cuenta de Mercado Pago con un clic (OAuth oficial). A partir de ese momento, cada vez que un jugador reserve en tu predio se generará un QR dinámico exclusivo para ese turno: el dinero se acredita directo en tu Mercado Pago y el turno pasa a «Confirmado» automáticamente sin que tengas que revisar comprobantes.",
  },
]

export default function FaqPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-12 md:py-16 space-y-10">
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 text-primary text-sm font-medium">
          <HelpCircle className="h-4 w-4" aria-hidden="true" />
          Centro de Ayuda
        </div>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
          Preguntas Frecuentes
        </h1>
        <p className="text-muted-foreground">
          Todo lo que necesitás saber sobre reservas, pagos, cancelaciones y gestión de complejos en El Potrero.
        </p>
      </div>

      <section className="space-y-4" aria-labelledby="faq-jugadores">
        <h2 id="faq-jugadores" className="text-xl font-semibold flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
          Para Jugadores
        </h2>
        <div className="grid gap-4">
          {FAQS_JUGADORES.map((item) => (
            <Card key={item.question}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">
                  {item.question}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {item.answer}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="space-y-4" aria-labelledby="faq-complejos">
        <h2 id="faq-complejos" className="text-xl font-semibold flex items-center gap-2">
          <Building2 className="h-5 w-5 text-primary" aria-hidden="true" />
          Para Dueños de Complejos
        </h2>
        <div className="grid gap-4">
          {FAQS_COMPLEJOS.map((item) => (
            <Card key={item.question}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold">
                  {item.question}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {item.answer}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <div className="rounded-xl border border-border/60 bg-muted/30 p-6 text-sm text-muted-foreground flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <p className="font-medium text-foreground">¿Tenés otra consulta?</p>
          <p>Revisá nuestros Términos o escribinos directamente a soporte.</p>
        </div>
        <div className="flex flex-wrap gap-4">
          <Link href="/terminos" className="text-primary font-medium underline underline-offset-4">
            Términos y Condiciones
          </Link>
          <Link href="/contacto" className="text-primary font-medium underline underline-offset-4">
            Contacto y Soporte
          </Link>
        </div>
      </div>
    </main>
  )
}
