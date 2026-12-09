'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { isIsoDate } from '@/lib/utils/dates'
import { dispatchSlotReleaseEmails } from '@/lib/notifications/outbox'

const date = z.string().refine(isIsoDate)
const createFields = z.object({
  court: z.string().uuid(),
  start: date,
  end: z.union([date, z.literal('')]),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  client: z.string().trim().min(1).max(120),
  price: z.string().regex(/^\d{1,8}(\.\d{1,2})?$/).transform(Number),
})
const changeFields = z.object({
  turn: z.string().uuid(),
  skip: date.optional(),
})

function refreshFixedTurns() {
  revalidatePath('/dashboard', 'layout')
  revalidatePath('/venue/[id]', 'page')
  revalidatePath('/booking/[courtId]', 'page')
}

export async function createFixedTurn(data: FormData) {
  const parsed = createFields.safeParse(Object.fromEntries(data))
  if (!parsed.success) return { error: 'Revisá la cancha, las fechas, el horario, el cliente y el precio.' }
  const { court, start, end, time, client, price } = parsed.data
  const db = await createClient()
  const { error } = await db.rpc('create_fixed_court_turn', {
    p_court: court,
    p_start: start,
    p_time: time,
    p_name: client,
    p_price: price,
    p_end: end || undefined,
  })
  if (error?.code === '23P01') return { error: 'Una fecha coincide con una reserva, un bloqueo u otro turno fijo.' }
  if (error?.code === '23514') return { error: 'Elegí un horario de inicio que figure en la grilla de esa cancha.' }
  if (error?.code === '22023') return { error: 'La primera fecha debe ser futura y la fecha final, igual o posterior.' }
  if (error?.code === '42501') return { error: 'No tenés permiso para crear turnos fijos en esa cancha.' }
  if (error) {
    console.error('createFixedTurn', error.code)
    return { error: 'No se pudo crear el turno fijo. Volvé a intentar.' }
  }
  refreshFixedTurns()
  return {}
}

export async function changeFixedTurn(data: FormData) {
  const parsed = changeFields.safeParse(Object.fromEntries(data))
  if (!parsed.success) return { error: 'Revisá el turno y la fecha.' }
  const db = await createClient()
  const { data: series } = await db.from('fixed_court_turns').select('court_id').eq('id', parsed.data.turn).maybeSingle()
  const { error } = await db.rpc('change_fixed_court_turn', {
    p_turn: parsed.data.turn,
    p_skip: parsed.data.skip,
  })
  if (error?.code === '22023') return { error: 'Solo podés saltear una fecha futura de un turno vigente.' }
  if (error?.code === '42501') return { error: 'No tenés permiso para cambiar ese turno.' }
  if (error) {
    console.error('changeFixedTurn', error.code)
    return { error: 'No se pudo cambiar el turno fijo. Volvé a intentar.' }
  }
  if (series?.court_id) dispatchSlotReleaseEmails(series.court_id)
  refreshFixedTurns()
  return {}
}
