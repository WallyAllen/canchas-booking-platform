'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const uuid = z.string().uuid()
const saveFields = z.object({
  venue: uuid, client: uuid.optional(), player: uuid.optional(),
  name: z.string().trim().min(1).max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(2000),
}).refine((value) => !!(value.player || value.name))
const assignFields = z.object({ client: uuid, type: z.enum(['booking', 'fixed']), turn: uuid })

export async function saveClientRecord(data: FormData) {
  const parsed = saveFields.safeParse(Object.fromEntries(data))
  if (!parsed.success) return { error: 'Revisá el nombre, teléfono y notas de la ficha.' }
  const { venue, client, player, name, phone, notes } = parsed.data
  const db = await createClient()
  const { error } = await db.rpc('save_venue_client', {
    p_venue: venue, p_client: client, p_player: player, p_name: name, p_phone: phone, p_notes: notes,
  })
  if (error?.code === '42501') return { error: error.message }
  if (error) {
    console.error('saveClientRecord', error.code)
    return { error: 'No se pudo guardar la ficha. Volvé a intentar.' }
  }
  revalidatePath('/dashboard/clientes')
  return {}
}

export async function assignClientTurn(data: FormData) {
  const parsed = assignFields.safeParse(Object.fromEntries(data))
  if (!parsed.success) return { error: 'Elegí un turno para vincular.' }
  const { client, type, turn } = parsed.data
  const db = await createClient()
  const { error } = await db.rpc('assign_venue_client', {
    p_client: client, p_booking: type === 'booking' ? turn : undefined, p_fixed: type === 'fixed' ? turn : undefined,
  })
  if (error?.code === '42501' || error?.code === '22023') return { error: error.message }
  if (error) {
    console.error('assignClientTurn', error.code)
    return { error: 'No se pudo vincular el turno. Volvé a intentar.' }
  }
  revalidatePath('/dashboard/clientes')
  revalidatePath('/dashboard/estadisticas')
  return {}
}
