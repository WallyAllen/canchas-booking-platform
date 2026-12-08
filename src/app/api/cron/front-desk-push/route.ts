import { createHmac, timingSafeEqual } from 'node:crypto'
import { createAdminClient } from '@/lib/supabase/server'
import { intentarEnvio } from '@/lib/notifications/outbox'
import type { NotificationPayload } from '@/lib/notifications/deliver'

export const maxDuration = 30

export async function POST(request: Request) {
  const secret = process.env.FRONT_DESK_PUSH_SECRET
  const minute = request.headers.get('x-desk-minute') ?? ''
  const signature = request.headers.get('x-desk-signature') ?? ''
  if (!secret || !/^\d{1,12}$/.test(minute) || !/^[a-f0-9]{64}$/.test(signature)
    || Math.abs(Math.floor(Date.now() / 60_000) - Number(minute)) > 1) {
    return Response.json({ error: 'No autorizado' }, { status: 401 })
  }
  const expected = createHmac('sha256', secret).update(`front-desk-push:${minute}`).digest()
  if (!timingSafeEqual(Buffer.from(signature, 'hex'), expected)) {
    return Response.json({ error: 'No autorizado' }, { status: 401 })
  }
  if (!process.env.WEB_PUSH_PUBLIC_KEY || !process.env.WEB_PUSH_PRIVATE_KEY || !process.env.WEB_PUSH_SUBJECT) {
    return Response.json({ error: 'Web Push pendiente de configuración' }, { status: 503 })
  }
  const { data, error } = await createAdminClient().from('notification_outbox')
    .select('id,payload,attempts').eq('event', 'front_desk_push').eq('status', 'pending')
    .lte('next_attempt_at', new Date().toISOString()).order('next_attempt_at').limit(20)
  if (error) {
    console.error('Cola de avisos del mostrador', error.code)
    return Response.json({ error: 'No se pudo leer la cola' }, { status: 500 })
  }
  await Promise.all((data ?? []).map((row) => intentarEnvio(row.id, 'front_desk_push', row.payload as NotificationPayload, row.attempts)))
  return Response.json({ procesadas: data?.length ?? 0 })
}
