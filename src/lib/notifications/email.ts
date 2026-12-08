import { Resend } from 'resend'
import { Booking, Profile, Venue } from '@/types/domain'
import { formatBookingDate, hoursUntilBooking } from '@/lib/utils/dates'
import {
  bookingConfirmationTemplate,
  reminderTemplate,
  cancellationTemplate,
  welcomeTemplate,
  announcementTemplate,
  arrepentimientoAckTemplate,
  bajaServicioConfirmTemplate,
  bajaServicioNoAccountTemplate
} from './templates'

const resend = new Resend(process.env.RESEND_API_KEY || 're_dummy_key')

/**
 * Envía y **lanza** si Resend rechaza.
 *
 * Dos motivos por los que hacía falta envolverlo. Primero, el SDK de Resend no
 * lanza ante un error de la API: devuelve `{ data, error }`, y nadie miraba ese
 * campo — un envío rechazado (clave inválida, dominio sin verificar, rate limit)
 * pasaba por exitoso. Segundo, cada función tenía su propio try/catch que se
 * tragaba lo que sí lanzaba.
 *
 * Con el outbox (migración 035) eso dejó de ser aceptable: si el fallo no se
 * propaga, la fila se marca 'sent' y el reintento nunca ocurre. El mecanismo de
 * reintentos entero depende de que este error salga a la superficie.
 */
async function enviar(
  payload: Parameters<typeof resend.emails.send>[0],
  options?: Parameters<typeof resend.emails.send>[1],
) {
  const { error } = await resend.emails.send(payload, options)
  if (error) {
    throw new Error(`Resend rechazó el envío: ${error.message ?? JSON.stringify(error)}`)
  }
}
/**
 * Remitente. Configurable porque Resend solo despacha desde dominios verificados
 * en la cuenta, y eso cambia según el entorno.
 *
 * `elpotrero.ar` tiene que estar dado de alta en Resend → Domains con sus
 * registros DNS; hasta entonces todo envío se rechaza aunque la API key sea
 * válida. Para probar sin DNS se puede apuntar RESEND_FROM_EMAIL al sandbox
 * (`onboarding@resend.dev`), que solo entrega a la casilla dueña de la cuenta.
 */
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'El Potrero <noreply@elpotrero.ar>'

export async function sendBookingConfirmation(booking: Booking, user: Profile, venue: Venue) {
  if (!user.email) return

  await enviar({
    from: FROM_EMAIL,
    to: user.email,
    subject: `¡Tu reserva en ${venue.name} está confirmada!`,
    html: bookingConfirmationTemplate(booking, user, venue)
  })
}

export async function sendBookingReminder(booking: Booking, user: Profile, venue: Venue) {
  if (!user.email) return

  await enviar({
    from: FROM_EMAIL,
    to: user.email,
    subject: `Recordatorio: Tu turno en ${venue.name} es hoy`,
    html: reminderTemplate(booking, user, venue)
  })
}

export async function sendBookingCancellation(booking: Booking, user: Profile, venue: Venue, refundAmount: number = 0) {
  if (!user.email) return

  await enviar({
    from: FROM_EMAIL,
    to: user.email,
    subject: `Cancelación de reserva en ${venue.name}`,
    html: cancellationTemplate(booking, user, venue, refundAmount)
  })
}

export async function sendWelcomeEmail(user: Profile) {
  if (!user.email) return

  await enviar({
    from: FROM_EMAIL,
    to: user.email,
    subject: '¡Bienvenido a El Potrero!',
    html: welcomeTemplate(user)
  })
}

export async function sendAnnouncementEmail(user: Profile, subject: string, message: string) {
  if (!user.email) return

  await enviar({
    from: FROM_EMAIL,
    to: user.email,
    subject,
    html: announcementTemplate(user, subject, message)
  })
}

export interface SlotReleaseEmail {
  email: string
  venue: string
  court: string
  courtId: string
  date: string
  time: string
}

export async function sendSlotReleaseEmail(slot: SlotReleaseEmail, outboxId?: string) {
  if (hoursUntilBooking(slot.date, slot.time) <= 0) return
  const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || (productionHost ? `https://${productionHost}` : 'http://localhost:3000')
  const url = new URL(`/booking/${slot.courtId}`, baseUrl)
  url.searchParams.set('date', slot.date)
  url.searchParams.set('time', slot.time)
  await enviar({
    from: FROM_EMAIL,
    to: slot.email,
    subject: 'Se liberó un turno que estabas esperando',
    text: `${slot.venue} · ${slot.court}\n${formatBookingDate(slot.date)} a las ${slot.time.slice(0, 5)}\n\nConsultá la disponibilidad y reservá en ${url.toString()}`,
  }, outboxId ? { idempotencyKey: `slot-released/${outboxId}` } : undefined)
}

export async function sendArrepentimientoAck(email: string, trackingCode: string) {
  await enviar({
    from: FROM_EMAIL,
    to: email,
    subject: `Recibimos tu solicitud — código ${trackingCode}`,
    html: arrepentimientoAckTemplate(trackingCode)
  })
}

export async function sendBajaServicioConfirm(email: string, trackingCode: string, confirmUrl: string) {
  await enviar({
    from: FROM_EMAIL,
    to: email,
    subject: `Confirmá la baja de tu cuenta — código ${trackingCode}`,
    html: bajaServicioConfirmTemplate(trackingCode, confirmUrl)
  })
}

export async function sendBajaServicioNoAccount(email: string, trackingCode: string) {
  await enviar({
    from: FROM_EMAIL,
    to: email,
    subject: `No encontramos tu cuenta — código ${trackingCode}`,
    html: bajaServicioNoAccountTemplate(trackingCode)
  })
}
