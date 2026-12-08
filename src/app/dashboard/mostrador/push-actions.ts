'use server'

import { z } from 'zod'
import { isPushEndpoint } from '@/lib/notifications/frontDeskPush'
import { createClient } from '@/lib/supabase/server'

const endpointSchema = z.string().max(2048).refine(isPushEndpoint)
const subscriptionSchema = z.object({
  endpoint: endpointSchema,
  keys: z.object({ p256dh: z.string().regex(/^[A-Za-z0-9_-]{87}$/), auth: z.string().regex(/^[A-Za-z0-9_-]{22}$/) }),
})

export async function loadFrontDeskPush(endpoint: string) {
  if (!endpointSchema.safeParse(endpoint).success) return false
  const db = await createClient()
  const { data, error } = await db.rpc('front_desk_push_enabled', { p_endpoint: endpoint })
  if (error) {
    console.error('Estado de los avisos del mostrador', error.code)
    throw new Error('No se pudo consultar el estado de los avisos.')
  }
  return data === true
}

export async function enableFrontDeskPush(input: unknown) {
  const parsed = subscriptionSchema.safeParse(input)
  if (!parsed.success) return { error: 'El servicio de avisos de este navegador no es compatible.' }
  if (!process.env.WEB_PUSH_PUBLIC_KEY || !process.env.WEB_PUSH_PRIVATE_KEY || !process.env.WEB_PUSH_SUBJECT) {
    return { error: 'Los avisos todavía no están configurados.' }
  }
  const db = await createClient()
  const { endpoint, keys } = parsed.data
  const { error } = await db.rpc('set_front_desk_push', { p_endpoint: endpoint, p_p256dh: keys.p256dh, p_auth: keys.auth })
  if (error) {
    console.error('Alta de avisos del mostrador', error.code)
    return { error: 'No se pudieron activar los avisos. Probá con una suscripción nueva en este navegador.' }
  }
  return {}
}

export async function disableFrontDeskPush(endpoint: string) {
  if (!endpointSchema.safeParse(endpoint).success) return { error: 'Suscripción inválida.' }
  const db = await createClient()
  const { error } = await db.rpc('set_front_desk_push', { p_endpoint: endpoint })
  if (error) {
    console.error('Baja de avisos del mostrador', error.code)
    return { error: 'No se pudieron desactivar los avisos. Volvé a intentar.' }
  }
  return {}
}
