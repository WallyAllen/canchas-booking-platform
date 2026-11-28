import { MercadoPagoConfig, Preference, PaymentRefund } from 'mercadopago'

export interface CreatePreferenceParams {
  title: string
  price: number
  bookingId: string
  courtId: string
  venueId: string
  accessToken: string
}

export async function createPaymentPreference({
  title,
  price,
  bookingId,
  courtId,
  venueId,
  accessToken,
}: CreatePreferenceParams) {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

  if (!accessToken || accessToken.startsWith('TEST-')) {
    console.log('Mocking Mercado Pago payment due to missing or TEST- token')
    const mockUrl = `${baseUrl}/mock-payment?booking_id=${bookingId}&court_id=${courtId}&price=${price}`
    return {
      id: 'mock_preference_id_' + bookingId,
      init_point: mockUrl,
      sandbox_init_point: mockUrl,
    }
  }

  // Config por request con el accessToken OAuth del complejo dueño de la cancha.
  const client = new MercadoPagoConfig({
    accessToken,
    options: { timeout: 5000 },
  })
  const preference = new Preference(client)

  const notificationUrl = new URL(`${baseUrl}/api/webhooks/mercadopago`)
  notificationUrl.searchParams.set('venue_id', venueId)

  try {
    const result = await preference.create({
      body: {
        items: [
          {
            id: bookingId,
            title,
            quantity: 1,
            unit_price: Number(price.toFixed(2)),
            currency_id: 'ARS',
          },
        ],
        back_urls: {
          success: `${baseUrl}/booking/${courtId}/success?booking_id=${bookingId}`,
          failure: `${baseUrl}/booking/${courtId}?error=payment_failed`,
          pending: `${baseUrl}/booking/${courtId}?error=payment_pending`,
        },
        auto_return: 'approved',
        notification_url: notificationUrl.toString(),
        external_reference: bookingId,
        payment_methods: {
          excluded_payment_types: [
            { id: 'ticket' }, // Excluimos pagos en efectivo porque la seña debe ser instantánea
          ],
          installments: 1,
        },
      },
      // Una reserva = una preferencia. Si el usuario reintenta el checkout de la
      // misma reserva, Mercado Pago devuelve la preferencia que ya existe en vez
      // de cobrar dos veces.
      requestOptions: { idempotencyKey: `preference:${bookingId}` },
    })

    return {
      id: result.id,
      init_point: result.init_point,
      sandbox_init_point: result.sandbox_init_point,
    }
  } catch (error) {
    console.error('Error creating MercadoPago preference:', error)
    throw new Error('Error al inicializar el pago con Mercado Pago.')
  }
}

export interface RefundPaymentParams {
  bookingId: string
  mpPaymentId: string
  accessToken: string
}

/**
 * Ejecuta el reintegro total de un cobro en la cuenta de Mercado Pago del complejo
 * cuando el jugador cancela con > 6 hs de anticipación (Cláusula 7.2 TyC).
 * No lanza excepción si falla (p. ej. si el complejo retiró el saldo de su cuenta MP):
 * registra el aviso para que el complejo complete el reintegro dentro del plazo legal.
 */
export async function refundMercadoPagoPayment({
  bookingId,
  mpPaymentId,
  accessToken,
}: RefundPaymentParams): Promise<{ refunded: boolean; refundId?: string }> {
  if (
    !accessToken ||
    accessToken.startsWith('TEST-') ||
    accessToken.startsWith('mock_') ||
    mpPaymentId.startsWith('mock_')
  ) {
    return { refunded: true, refundId: `mock_refund_${mpPaymentId}` }
  }

  try {
    const client = new MercadoPagoConfig({
      accessToken,
      options: { timeout: 5000 },
    })
    const refundClient = new PaymentRefund(client)
    const response = await refundClient.total({
      payment_id: mpPaymentId,
      requestOptions: { idempotencyKey: `refund:${bookingId}` },
    })
    return {
      refunded: true,
      refundId: response.id !== undefined ? String(response.id) : undefined,
    }
  } catch (error) {
    console.error(
      `[MercadoPago] No se pudo reembolsar automáticamente el pago ${mpPaymentId} de la reserva ${bookingId}. El complejo deberá reembolsarlo manualmente:`,
      error
    )
    return { refunded: false }
  }
}
