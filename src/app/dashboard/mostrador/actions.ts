'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { CASH_METHOD_KEYS } from '@/lib/booking/dailyOperations'
import { complexHref } from '@/lib/dashboard/venue-paths'
import { dispatchSlotReleaseEmails } from '@/lib/notifications/outbox'
import { createClient } from '@/lib/supabase/server'
import { isIsoDate } from '@/lib/utils/dates'

const uuid = z.string().uuid()
const date = z.string().refine(isIsoDate)
const price = z.string().regex(/^\d{1,8}(\.\d{1,2})?$/).transform(Number)
const name = z.string().trim().min(1).max(100)
const operations = z.discriminatedUnion('operation', [
  z.object({ operation: z.literal('book'), venue: uuid, day: date,
    slot: z.string().regex(/^[0-9a-f-]{36}\|[0-2]\d:[0-5]\d:[0-5]\d$/i),
    customer: name, price }),
  z.object({ operation: z.literal('cancel'), venue: uuid, booking: uuid }),
  z.object({ operation: z.literal('addStaff'), venue: uuid, email: z.string().trim().email().max(254) }),
  z.object({ operation: z.literal('removeStaff'), venue: uuid, employee: uuid }),
  z.object({ operation: z.literal('product'), venue: uuid, product: uuid.optional(), name, price,
    stock: z.string().regex(/^-?\d{1,7}$/).transform(Number), active: z.enum(['true', 'false']),
    expected: z.string().regex(/^\d{1,7}$/).transform(Number).optional() }),
  z.object({ operation: z.literal('sell'), venue: uuid, product: uuid, day: date, price,
    quantity: z.string().regex(/^\d{1,4}$/).transform(Number), method: z.enum(CASH_METHOD_KEYS), request: uuid }),
])

export async function updateFrontDesk(data: FormData): Promise<{ error?: string }> {
  const parsed = operations.safeParse(Object.fromEntries(data))
  if (!parsed.success) return { error: 'Revisá los datos del formulario.' }
  const entry = parsed.data
  const db = await createClient()

  async function save() {
    switch (entry.operation) {
      case 'book': {
        const [court, time] = entry.slot.split('|')
        if (!uuid.safeParse(court).success) return { error: { code: '22023', message: 'Seleccioná un turno.' } }
        return db.rpc('front_desk_book', {
          p_venue: entry.venue, p_court: court, p_day: entry.day, p_time: time,
          p_customer: entry.customer, p_price: entry.price,
        })
      }
      case 'cancel': {
        const result = await db.rpc('front_desk_cancel_manual', { p_venue: entry.venue, p_booking: entry.booking })
        if (result.data) dispatchSlotReleaseEmails(result.data)
        return result
      }
      case 'addStaff':
        return db.rpc('set_venue_staff', { p_venue: entry.venue, p_email: entry.email })
      case 'removeStaff':
        return db.rpc('set_venue_staff', { p_venue: entry.venue, p_remove: entry.employee })
      case 'product':
        return db.rpc('save_buffet_product', {
          p_venue: entry.venue, p_product: entry.product, p_name: entry.name, p_price: entry.price,
          p_delta: entry.stock, p_active: entry.active === 'true', p_expected_stock: entry.expected,
        })
      case 'sell':
        return db.rpc('sell_buffet_product', {
          p_venue: entry.venue, p_product: entry.product, p_quantity: entry.quantity, p_method: entry.method,
          p_unit_price: entry.price, p_day: entry.day, p_request: entry.request,
        })
    }
  }

  const { error } = await save()
  if (error) {
    if (error.code === '42501' || error.code === '22023') return { error: error.message }
    if (['23505', '23P01', '23514'].includes(error.code)) {
      return { error: entry.operation === 'book' ? 'Ese turno ya no está disponible.' :
        entry.operation === 'product' ? 'El nombre ya existe o el stock está fuera de rango.' :
          'El estado del producto cambió. Actualizá la página y volvé a intentar.' }
    }
    console.error('Mostrador', entry.operation, error.code)
    return { error: 'No se pudo guardar. Volvé a intentar.' }
  }
  revalidatePath(complexHref(entry.venue, 'mostrador'))
  if (entry.operation === 'book' || entry.operation === 'cancel') {
    revalidatePath(complexHref(entry.venue, 'bookings'))
    revalidatePath(complexHref(entry.venue, 'schedule'))
    revalidatePath(complexHref(entry.venue, 'clientes'))
  }
  if (entry.operation === 'book' || entry.operation === 'cancel' || entry.operation === 'sell') {
    revalidatePath(complexHref(entry.venue))
    revalidatePath(complexHref(entry.venue, 'caja'))
    revalidatePath(complexHref(entry.venue, 'estadisticas'))
  }
  return {}
}
