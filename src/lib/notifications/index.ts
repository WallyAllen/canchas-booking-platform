import { encolarYEnviar } from './outbox'
import type { NotificationEvent, NotificationPayload } from './deliver'

export type { NotificationEvent, NotificationPayload }

/**
 * Dispatcher de notificaciones.
 *
 * Registra el envío en `notification_outbox` y lo intenta una vez. Si el intento
 * falla, la fila queda pendiente y /api/cron/notifications la reintenta con
 * backoff hasta 5 veces. Antes un fallo de Resend se perdía en un
 * console.error y el usuario nunca recibía su confirmación.
 *
 * Nunca rechaza: un problema de notificación no puede tumbar la confirmación de
 * una reserva. Quien llame decide si esperarla (`await`) o dejarla en manos de la
 * plataforma (`waitUntil`).
 */
export async function notify(event: NotificationEvent, data: NotificationPayload) {
  try {
    await encolarYEnviar(event, data)
  } catch (error) {
    console.error(`[notify] error inesperado despachando ${event}:`, error)
  }
}

/**
 * 3.7 — un mismo evento a varios destinatarios (cambio de Términos, aviso de
 * incidente). No existe una fila de outbox "para muchos": se sigue encolando
 * una fila por persona, como ya hace `notify()` para cada evento transaccional
 * — así cada envío reintenta y falla de forma independiente, sin que un
 * destinatario con el correo rebotado le impida llegar al resto.
 *
 * Secuencial y no en paralelo a propósito: un envío masivo puede ser a miles
 * de perfiles, y `Promise.all` los dispararía todos juntos contra Resend y
 * Postgres al mismo tiempo.
 */
export async function notifyMany(
  event: NotificationEvent,
  recipients: NonNullable<NotificationPayload['user']>[],
  data: Omit<NotificationPayload, 'user'>
) {
  for (const user of recipients) {
    await notify(event, { ...data, user })
  }
}
