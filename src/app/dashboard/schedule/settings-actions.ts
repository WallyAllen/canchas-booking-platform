'use server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { toMinutes } from '@/lib/utils/scheduleHours'
import { dispatchSlotReleaseEmails } from '@/lib/notifications/outbox'

const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const timestamp = z.string().regex(/^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d$/)
function refreshSchedule() {
  revalidatePath('/dashboard/schedule')
  revalidatePath('/dashboard/venue')
  revalidatePath('/dashboard/courts')
  revalidatePath('/venue/[id]', 'page')
}

export async function saveOpeningHours(data: FormData) {
  const db = await createClient()
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user) return { error: 'Volvé a iniciar sesión.' }
  const hours: Record<string, { open: string; close: string } | null> = {}
  const ranges: { start: number; end: number }[] = []
  for (let day = 0; day < 7; day++) {
    hours[day] = null
    if (!data.has('enabled-' + day)) continue
    const open = clock.safeParse(data.get('open-' + day))
    const close = clock.safeParse(data.get('close-' + day))
    if (!open.success || !close.success)
      return { error: 'Revisá la apertura y el cierre de los días habilitados.' }
    hours[day] = { open: open.data, close: close.data }
    const start = day * 1440 + toMinutes(open.data)
    let end = day * 1440 + toMinutes(close.data)
    if (end <= start) end += 1440
    ranges.push({ start, end })
  }
  if (ranges.some((r, i) => r.end > (ranges[i + 1]?.start ?? ranges[0].start + 7 * 1440))) {
    return { error: 'El cierre de un día se superpone con la apertura siguiente.' }
  }
  const { data: saved, error } = await db
    .from('venues')
    .update({ opening_hours: hours })
    .eq('id', String(data.get('venue')))
    .eq('owner_id', user.id)
    .select('id')
    .maybeSingle()
  if (error || !saved) return { error: 'No se pudieron guardar los horarios de este complejo.' }
  refreshSchedule()
  return {}
}

export async function saveCourtDuration(data: FormData) {
  const duration = Number(data.get('duration'))
  if (![60, 90, 120].includes(duration)) return { error: 'Elegí una duración válida.' }
  const db = await createClient()
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user) return { error: 'Volvé a iniciar sesión.' }
  const courtId = String(data.get('court'))
  const { data: court } = await db
    .from('courts')
    .select('venues!inner(owner_id)')
    .eq('id', courtId)
    .maybeSingle()
  if (court?.venues.owner_id !== user.id) return { error: 'No tenés acceso a esta cancha.' }
  const { error } = await db.from('courts').update({ slot_duration_minutes: duration }).eq('id', courtId)
  if (error) return { error: 'No se pudo actualizar la duración.' }
  refreshSchedule()
  return {}
}

export async function addCourtBlock(data: FormData) {
  const fields = z
    .object({
      court: z.string().uuid(),
      start: timestamp,
      end: timestamp,
      reason: z.enum(['lluvia', 'torneo', 'mantenimiento', 'evento']),
    })
    .safeParse(Object.fromEntries(data))
  if (!fields.success || fields.data.end <= fields.data.start)
    return { error: 'Revisá la cancha y el rango de fechas.' }
  const { court, start, end, reason } = fields.data
  const db = await createClient()
  const { error } = await db.rpc('add_court_block', {
    p_court: court,
    p_start: start,
    p_end: end,
    p_reason: reason,
    p_confirm_rain: data.has('rain'),
  })
  if (error?.code === '23P01') {
    return { error: 'El rango coincide con una reserva, un bloqueo u otro turno fijo. Para bloquear una fecha de un turno fijo, salteala primero en el calendario.' }
  }
  if (error) return { error: 'No se pudo bloquear ese rango. Revisá las fechas y las reservas en curso.' }
  refreshSchedule()
  revalidatePath('/dashboard/bookings')
  return {}
}

export async function removeCourtBlock(data: FormData) {
  const db = await createClient()
  const { data: removed, error } = await db
    .from('court_calendar_entries')
    .delete()
    .eq('id', String(data.get('block')))
    .is('booking_id', null)
    .select('court_id')
    .maybeSingle()
  if (error || !removed) return { error: 'El bloqueo ya no está disponible.' }
  dispatchSlotReleaseEmails(removed.court_id)
  refreshSchedule()
  return {}
}

export async function closeRainRefund(data: FormData) {
  if (!data.has('returned')) return { error: 'Confirmá que se devolvió la seña.' }
  const db = await createClient()
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user) return { error: 'Volvé a iniciar sesión.' }
  const id = String(data.get('booking'))
  const { data: booking } = await db
    .from('bookings')
    .select('courts!inner(venues!inner(owner_id))')
    .eq('id', id)
    .maybeSingle()
  if (booking?.courts.venues.owner_id !== user.id) return { error: 'Reserva no disponible.' }
  const { data: saved, error } = await db
    .from('bookings')
    .update({ payment_status: 'refunded' })
    .eq('id', id)
    .eq('status', 'cancelled')
    .eq('cancelled_reason', 'venue_rain')
    .in('payment_status', ['paid', 'awaiting_verification'])
    .select('id')
    .maybeSingle()
  if (!saved || error) return { error: 'No se pudo registrar la devolución.' }
  revalidatePath('/dashboard/schedule')
  revalidatePath('/dashboard/bookings')
  return {}
}
