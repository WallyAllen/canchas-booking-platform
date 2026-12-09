import { sendNotification, WebPushError } from 'web-push'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/server'

export function isPushEndpoint(raw: string) {
  try {
    const url = new URL(raw)
    const host = url.hostname
    const allowed = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com'].includes(host)
      || host.endsWith('.notify.windows.com') || host.endsWith('.push.apple.com')
    return allowed && url.protocol === 'https:' && !url.port && !url.username && !url.password
      && !url.hash && url.pathname.length > 1
  } catch {
    return false
  }
}

const deviceSchema = z.object({
  id: z.string().uuid(), endpoint: z.string().max(2048), p256dh: z.string(), auth_key: z.string(),
  kind: z.enum(['booking', 'transfer', 'message']),
})

export async function deliverFrontDeskPush(event: string, device: string) {
  const db = createAdminClient()
  const { data, error } = await db.rpc('front_desk_push_devices', { p_event: event, p_device: device }).maybeSingle()
  if (error) throw new Error(`Error consultando el dispositivo push (${error.code})`)
  if (!data) return
  const subscription = deviceSchema.parse(data)
  const venueEvent = await db.from('venue_live_events').select('venue_id').eq('id', event).maybeSingle()
  if (venueEvent.error) throw new Error(`Error consultando el complejo del aviso (${venueEvent.error.code})`)
  if (!venueEvent.data) return
  if (!isPushEndpoint(subscription.endpoint)) return

  const { WEB_PUSH_PUBLIC_KEY, WEB_PUSH_PRIVATE_KEY, WEB_PUSH_SUBJECT } = process.env
  if (!WEB_PUSH_PUBLIC_KEY || !WEB_PUSH_PRIVATE_KEY || !WEB_PUSH_SUBJECT) {
    throw new Error('Web Push pendiente de configuración')
  }
  const messages = {
    booking: 'Hay una nueva reserva confirmada.',
    transfer: 'Hay una transferencia para revisar.',
    message: 'Hay un mensaje nuevo.',
  }
  try {
    await sendNotification({
      endpoint: subscription.endpoint,
      keys: { p256dh: subscription.p256dh, auth: subscription.auth_key },
    }, JSON.stringify({ body: messages[subscription.kind], tag: event, venueId: venueEvent.data.venue_id }), {
      vapidDetails: { subject: WEB_PUSH_SUBJECT, publicKey: WEB_PUSH_PUBLIC_KEY, privateKey: WEB_PUSH_PRIVATE_KEY },
      TTL: 600, timeout: 3000,
    })
  } catch (error) {
    if (error instanceof WebPushError && [404, 410].includes(error.statusCode)) {
      const result = await db.from('venue_push_devices').delete().eq('id', subscription.id)
        .eq('endpoint', subscription.endpoint).eq('p256dh', subscription.p256dh).eq('auth_key', subscription.auth_key)
      if (result.error) throw new Error(`Error retirando la suscripción vencida (${result.error.code})`)
      return
    }
    throw new Error(`Entrega push fallida (${error instanceof WebPushError ? error.statusCode : 'red o configuración'})`)
  }
}
