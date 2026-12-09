'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { CASH_METHOD_KEYS } from '@/lib/booking/dailyOperations'
import { complexHref } from '@/lib/dashboard/venue-paths'
import { isIsoDate } from '@/lib/utils/dates'

const uuid = z.string().uuid()
const date = z.string().refine(isIsoDate)
const money = z.string().regex(/^-?\d{1,10}(\.\d{1,2})?$/).transform(Number)
const cashFields = z.object({
  venue: uuid,
  day: date,
  kind: z.enum(['balance', 'debt', 'expense', 'reversal', 'refund']),
  method: z.enum(CASH_METHOD_KEYS).optional(),
  amount: money.optional(),
  description: z.string().trim().min(1).max(160).optional(),
  booking: uuid.optional(),
  fixed: uuid.optional(),
  occurrence: date.optional(),
  reverses: uuid.optional(),
  request: uuid,
})
const closeFields = z.object({
  venue: uuid, day: date, cash: money, transfer: money, mercadopago: money, card: money,
})

export async function writeCash(data: FormData) {
  const parsed = cashFields.safeParse(Object.fromEntries(data))
  if (!parsed.success) return { error: 'Revisá los datos del movimiento.' }
  const value = parsed.data
  const db = await createClient()
  const { error } = await db.rpc('write_venue_cash', {
    p_venue: value.venue, p_day: value.day, p_kind: value.kind, p_amount: value.amount,
    p_method: value.method, p_description: value.description, p_booking: value.booking,
    p_fixed: value.fixed, p_occurrence: value.occurrence, p_reverses: value.reverses, p_request: value.request,
  })
  if (error?.code === '22023' || error?.code === '42501') return { error: error.message }
  if (error) {
    console.error('writeCash', error.code)
    return { error: 'No se pudo registrar el movimiento. Volvé a intentar.' }
  }
  revalidatePath(complexHref(value.venue, 'caja'))
  revalidatePath(complexHref(value.venue, 'mostrador'))
  revalidatePath(complexHref(value.venue))
  revalidatePath(complexHref(value.venue, 'estadisticas'))
  if (value.kind === 'refund') revalidatePath(complexHref(value.venue, 'bookings'))
  return {}
}

export async function closeCash(data: FormData) {
  const parsed = closeFields.safeParse(Object.fromEntries(data))
  if (!parsed.success) return { error: 'Completá el importe de cada medio de pago.' }
  const { venue, day, ...counted } = parsed.data
  const db = await createClient()
  const { error } = await db.rpc('close_venue_cash', { p_venue: venue, p_day: day, p_counted: counted })
  if (error?.code === '22023' || error?.code === '42501') return { error: error.message }
  if (error) {
    console.error('closeCash', error.code)
    return { error: 'No se pudo cerrar la caja. Volvé a intentar.' }
  }
  revalidatePath(complexHref(venue, 'caja'))
  revalidatePath(complexHref(venue, 'mostrador'))
  return {}
}
