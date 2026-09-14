import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { notify } from '@/lib/notifications'
import { parseBookingDateTime } from '@/lib/booking/policy'
import type { BookingWithDetails } from '@/types/domain'

/**
 * Manda el recordatorio a los turnos confirmados de hoy.
 *
 * Reemplaza a `supabase/functions/send-reminder`, que marcaba
 * `reminder_sent = true` sin enviar nada — nunca hizo el fetch que su propio
 * comentario decía que "asumíamos", y tampoco estaba agendada.
 *
 * Corre una vez al día, como `/api/cron/notifications`: el plan de Vercel no
 * agenda Cron Jobs con más frecuencia. Por eso el recordatorio es "tenés un
 * partido hoy" y no "en 2 horas" — con una sola corrida diaria no hay forma
 * honesta de prometer una ventana horaria fija.
 *
 * Usa el mismo outbox que el resto de las notificaciones: `notify()` no
 * devuelve el control hasta que la notificación queda encolada con
 * reintento, así que `reminder_sent` se marca después de eso, no antes. Es
 * la inversión exacta del bug que reemplaza.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      console.error('CRON_SECRET no está configurada — se rechazan los recordatorios.')
      return NextResponse.json({ error: 'Cron no configurado' }, { status: 500 })
    }
  } else if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const supabase = createAdminClient()
  const now = new Date()
  // La corrida está agendada a la mañana en ART (ver vercel.json), así que la
  // fecha calendario coincide en ambos husos y no hace falta convertir.
  const hoy = now.toISOString().split('T')[0]

  const { data, error } = await supabase
    .from('bookings')
    .select('*, profiles(*), courts(*, venues(*))')
    .eq('status', 'confirmed')
    .eq('reminder_sent', false)
    .eq('booking_date', hoy)

  if (error) {
    console.error('[cron/reminders] no se pudo leer las reservas:', error)
    return NextResponse.json({ error: 'Error leyendo reservas' }, { status: 500 })
  }

  const bookings = (data ?? []) as unknown as BookingWithDetails[]
  // Descarta los turnos de hoy que ya arrancaron (p. ej. un partido temprano,
  // antes de que corriera este cron): recordar algo que ya pasó no tiene caso.
  const aRecordar = bookings.filter((b) => parseBookingDateTime(b.booking_date, b.start_time) > now)

  let enviados = 0
  for (const booking of aRecordar) {
    await notify('booking_reminder', {
      booking,
      user: booking.profiles,
      venue: booking.courts.venues
    })

    const { error: updateError } = await supabase
      .from('bookings')
      .update({ reminder_sent: true })
      .eq('id', booking.id)

    if (updateError) {
      console.error(`[cron/reminders] no se pudo marcar reminder_sent en ${booking.id}:`, updateError)
      continue
    }
    enviados++
  }

  return NextResponse.json({ recordados: enviados })
}
