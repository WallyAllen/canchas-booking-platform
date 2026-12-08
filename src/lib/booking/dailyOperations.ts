import { cache } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export const CASH_METHODS = {
  cash: 'Efectivo',
  transfer: 'Transferencia',
  mercadopago: 'Mercado Pago',
  card: 'Tarjeta',
} as const

export type CashMethod = keyof typeof CASH_METHODS
export const CASH_METHOD_KEYS = ['cash', 'transfer', 'mercadopago', 'card'] as const

export function cashTotals(entries: { method: string | null; amount: number }[]) {
  const cents: Record<CashMethod, number> = { cash: 0, transfer: 0, mercadopago: 0, card: 0 }
  for (const entry of entries) {
    const method = CASH_METHOD_KEYS.find((key) => key === entry.method)
    if (method) cents[method] += Math.round(entry.amount * 100)
  }
  for (const method of CASH_METHOD_KEYS) cents[method] /= 100
  return cents
}

export const operationVenue = cache(async (id?: string) => {
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) redirect('/login?next=/dashboard')
  const { data: venues, error } = await db.from('venues')
    .select('id,name,courts(id,name)')
    .eq('owner_id', user.id)
    .order('created_at')
    .order('id')
  if (error) throw error
  const venue = id ? venues.find((v) => v.id === id) : venues[0]
  if (!venue) redirect('/dashboard')
  return { db, venue, venues }
})
