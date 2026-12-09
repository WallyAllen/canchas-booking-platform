export const CASH_METHODS = {
  cash: 'Efectivo',
  transfer: 'Transferencia',
  mercadopago: 'Mercado Pago',
  card: 'Tarjeta',
} as const

export type CashMethod = keyof typeof CASH_METHODS
export const CASH_METHOD_KEYS = ['cash', 'transfer', 'mercadopago', 'card'] as const
