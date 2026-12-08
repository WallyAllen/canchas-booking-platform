import { createClient, createAdminClient } from '@/lib/supabase/server'
import { resolvePrice } from './resolvePrice'
import { futureSlot } from './schedule'
import { dayOfWeekFromIsoDate } from '@/lib/utils/scheduleHours'

export type DepositMethod = 'mercadopago' | 'transfer'

export interface PendingBooking {
  bookingId: string
  venueId: string
  /** Precio total del turno. */
  price: number
  /** Seña calculada según la configuración del complejo. */
  depositAmount: number
  /** Lo que queda por pagar después de aplicar créditos disponibles. */
  amountToPay: number
}

export class BookingError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
    this.name = 'BookingError'
  }
}

/**
 * Crea una reserva en estado `pending` y bloquea los créditos que apliquen.
 *
 * Es el único lugar donde se calcula el precio y la seña para una reserva nueva
 * de la plataforma: tanto el flujo de Mercado Pago como el de transferencia
 * pasan por acá, para que no vuelvan a divergir.
 *
 * El caller decide qué hacer después según `amountToPay` y el método elegido.
 */
export async function createPendingBooking(params: {
  courtId: string
  date: string
  time: string
  userId: string
  depositMethod: DepositMethod
}): Promise<PendingBooking> {
  const { courtId, date, time, userId, depositMethod } = params

  const supabase = await createClient()
  const adminSupabase = createAdminClient()

  const { data: court } = await supabase.from('courts')
    .select('venue_id, venues(require_deposit, deposit_percentage)')
    .eq('id', courtId)
    .single()

  if (!court) {
    throw new BookingError('Cancha no encontrada', 404)
  }

  // Precio según pricing_rules para ese día y horario.
  const dayOfWeek = dayOfWeekFromIsoDate(date)
  const [rates,schedule] = await Promise.all([
    supabase.from('pricing_rules').select('*').eq('court_id',courtId).eq('day_of_week',dayOfWeek),
    supabase.rpc('get_schedule_slots',{p_venue_id:court.venue_id,p_date:date}),
  ])
  if (rates.error || schedule.error) throw new BookingError('No se pudo consultar la grilla',503)
  const price = resolvePrice(rates.data ?? [],courtId,dayOfWeek,time)
  const slot = schedule.data?.find(s => s.court_id===courtId && s.start_time.slice(0,5)===time && s.priced && futureSlot(s))
  if (!price) throw new BookingError('Este turno no tiene tarifa configurada.',409)
  if (!slot) throw new BookingError('Este turno queda fuera del horario disponible.',409)

  const venueId = court.venue_id as string
  const requireDeposit = court.venues?.require_deposit ?? true
  const depositPercentage = court.venues?.deposit_percentage ?? 30

  const depositAmount = requireDeposit ? Math.ceil((price * depositPercentage) / 100) : 0

  const { data: booking, error: insertError } = await adminSupabase.from('bookings')
    .insert({
      user_id: userId,
      court_id: courtId,
      booking_date: date,
      start_time: `${time}:00`,
      end_time: slot.end_time,
      total_price: price,
      deposit_amount: depositAmount,
      deposit_method: depositMethod,
      payment_status: 'pending',
      status: 'pending'
    })
    .select()
    .single()

  if (insertError || !booking) {
    // Un reintento puede encontrar la reserva pendiente del mismo jugador.
    if (insertError && ['23505','23P01'].includes(insertError.code)) {
      const { data: existing } = await adminSupabase.from('bookings')
        .select('id, user_id, status, payment_status')
        .eq('court_id', courtId)
        .eq('booking_date', date)
        .eq('start_time', `${time}:00`)
        .neq('status', 'cancelled')
        .maybeSingle()

      const esPropiaYPendiente =
        existing?.user_id === userId &&
        existing?.status === 'pending' &&
        (existing?.payment_status === 'pending' || existing?.payment_status === 'awaiting_verification')

      if (existing && esPropiaYPendiente) {
        const {data: updated,error: updateError} = await adminSupabase
          .from('bookings')
          .update({
            deposit_amount: depositAmount,
            deposit_method: depositMethod,
            total_price: price,
          })
          .eq('id', existing.id).eq('user_id',userId).eq('status','pending')
          .eq('payment_status',existing.payment_status).select('id').maybeSingle()
        if (updateError || !updated) throw new BookingError('La reserva cambió. Volvé a consultar el turno.',409)

        return {
          bookingId: existing.id,
          venueId,
          price,
          depositAmount,
          amountToPay: depositAmount
        }
      }

      throw new BookingError('Ese turno ya fue reservado', 409)
    }
    console.error('Error creando reserva pendiente:', insertError)
    throw new BookingError('Error creando reserva temporal', 500)
  }

  return {
    bookingId: booking.id,
    venueId,
    price,
    depositAmount,
    amountToPay: depositAmount
  }
}
