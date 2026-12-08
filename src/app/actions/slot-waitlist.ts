'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { isIsoDate } from '@/lib/utils/dates'

const uuid = z.string().uuid()
const slot = z.object({
  court: uuid,
  date: z.string().refine(isIsoDate),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/),
})

export async function joinSlotWaitlist(data: FormData) {
  const parsed = slot.safeParse(Object.fromEntries(data))
  if (!parsed.success) return { error: 'Turno inválido.' }
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) return { signIn: true }
  const { court, date, time } = parsed.data
  const { error } = await db.rpc('join_slot_waitlist', { p_court: court, p_day: date, p_time: time })
  if (error?.code === '22023') return { error: error.message }
  if (error) {
    console.error('joinSlotWaitlist', error.code)
    return { error: 'No se pudo activar el aviso. Volvé a intentar.' }
  }
  revalidatePath('/bookings')
  return {}
}

export async function leaveSlotWaitlist(data: FormData) {
  const id = uuid.safeParse(data.get('id'))
  if (!id.success) return { error: 'Aviso inválido.' }
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) return { error: 'Volvé a ingresar para gestionar tus avisos.' }
  const { error } = await db.from('slot_waitlist').delete().eq('id', id.data).eq('user_id', user.id)
  if (error) {
    console.error('leaveSlotWaitlist', error.code)
    return { error: 'No se pudo quitar el aviso. Volvé a intentar.' }
  }
  revalidatePath('/bookings')
  return {}
}
