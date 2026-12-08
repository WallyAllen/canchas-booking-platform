import {
  sendBookingConfirmation,
  sendBookingReminder,
  sendBookingCancellation,
  sendWelcomeEmail,
  sendAnnouncementEmail,
  sendSlotReleaseEmail,
  type SlotReleaseEmail,
} from './email'
import type { Booking, Profile, Venue } from '@/types/domain'
import { deliverFrontDeskPush } from './frontDeskPush'

export type NotificationEvent =
  | 'booking_confirmed'
  | 'booking_reminder'
  | 'booking_cancelled'
  | 'welcome'
  | 'announcement'
  | 'slot_released'
  | 'front_desk_push'

export interface NotificationPayload {
  user?: Profile & { email?: string | null; phone?: string | null }
  booking?: Booking
  venue?: Venue
  refundAmount?: number
  /** Solo para 'announcement': asunto y cuerpo del aviso masivo (3.7). */
  subject?: string
  message?: string
  slotRelease?: SlotReleaseEmail
  frontDeskPush?: { event: string; device: string }
}

/**
 * Hace el envío real. **Lanza** si algún canal falla.
 *
 * Es lo contrario de lo que hacía `notify()`, que se tragaba todo con un
 * try/catch y un `Promise.allSettled` sin mirar los resultados: así el fallo era
 * invisible y no había nada que reintentar. Acá el error tiene que propagarse
 * para que el outbox lo registre y agende otro intento; quien no quiera que un
 * fallo de notificación lo afecte, que use `notify()`.
 */
export async function deliver(event: NotificationEvent, data: NotificationPayload, outboxId?: string) {
  switch (event) {
    case 'front_desk_push':
      if (!data.frontDeskPush) throw new Error('front_desk_push sin evento o dispositivo')
      await deliverFrontDeskPush(data.frontDeskPush.event, data.frontDeskPush.device)
      return
    case 'welcome':
      if (!data.user) throw new Error('welcome sin user')
      await sendWelcomeEmail(data.user)
      return

    case 'booking_confirmed':
      if (!data.booking || !data.user || !data.venue) throw new Error('booking_confirmed incompleto')
      await sendBookingConfirmation(data.booking, data.user, data.venue)
      return

    case 'booking_reminder':
      if (!data.booking || !data.user || !data.venue) throw new Error('booking_reminder incompleto')
      await sendBookingReminder(data.booking, data.user, data.venue)
      return

    case 'booking_cancelled':
      if (!data.booking || !data.user || !data.venue) throw new Error('booking_cancelled incompleto')
      await sendBookingCancellation(data.booking, data.user, data.venue, data.refundAmount)
      return

    case 'announcement':
      if (!data.user || !data.subject || !data.message) throw new Error('announcement incompleto')
      await sendAnnouncementEmail(data.user, data.subject, data.message)
      return

    case 'slot_released':
      if (!data.slotRelease) throw new Error('slot_released incompleto')
      await sendSlotReleaseEmail(data.slotRelease, outboxId)
      return
  }
}
