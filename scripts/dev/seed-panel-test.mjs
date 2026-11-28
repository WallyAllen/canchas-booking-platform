#!/usr/bin/env node
// Datos para probar a mano los arreglos del panel (etapa 0) contra Supabase
// LOCAL. Complementa supabase/seed.sql sin modificarlo. Se puede correr varias
// veces: deja siempre el mismo estado, con las fechas de hoy.
//
//   node --env-file=.env.local scripts/dev/seed-panel-test.mjs
//
// Qué deja en «La Redonda Fútbol» (el primer complejo del dueño del seed):
// - Tarifas todos los días de 08:00 a 23:59 en las dos canchas, y una promo de
//   10 a 12 en la Cancha 1. Reemplazan las tarifas del seed de esas canchas.
// - Cancha 2 con turnos de 90 minutos, para probar 23:00 + 90 (B3).
// - Reservas de hoy a las 10 (fuera del viejo 16 a 23, B1), una pendiente por
//   transferencia, una cancelada y una de ayer que no se presentó (B7, B9).
// - Consentimiento de transferencia internacional cargado para el dueño y el
//   jugador, para que el middleware no los mande a /consentimiento-transferencia.

import { SEED_USERS, localAdminClient, todayArgentina } from './local-supabase.mjs'

const supabase = localAdminClient()

const VENUE = '11111111-1111-1111-1111-111111111111' // La Redonda Fútbol
const CANCHA_1 = 'aaaa1111-aaaa-1111-aaaa-1111aaaa1111' // 60 min
const CANCHA_2 = 'aaaa2222-aaaa-2222-aaaa-2222aaaa2222' // pasa a 90 min

function addDays(date, days) {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

async function check(label, promise) {
  const { error } = await promise
  if (error) {
    console.error(`✖ ${label}:`, error.message)
    process.exit(1)
  }
  console.log(`✔ ${label}`)
}

const today = todayArgentina()
const yesterday = addDays(today, -1)
const now = new Date().toISOString()

await check(
  'Cancha 2 con turnos de 90 minutos',
  supabase.from('courts').update({ slot_duration_minutes: 90 }).eq('id', CANCHA_2)
)

await check(
  'Tarifas anteriores de las dos canchas borradas',
  supabase.from('pricing_rules').delete().in('court_id', [CANCHA_1, CANCHA_2])
)

const rules = []
for (let day = 0; day <= 6; day++) {
  rules.push(
    { court_id: CANCHA_1, day_of_week: day, start_time: '08:00', end_time: '23:59', price: 15000, promo_price: null, is_promo_active: false },
    { court_id: CANCHA_1, day_of_week: day, start_time: '10:00', end_time: '12:00', price: 15000, promo_price: 12000, is_promo_active: true },
    { court_id: CANCHA_2, day_of_week: day, start_time: '08:00', end_time: '23:59', price: 18000, promo_price: null, is_promo_active: false },
  )
}
await check(`Tarifas cargadas (${rules.length} filas)`, supabase.from('pricing_rules').insert(rules))

const jugador = SEED_USERS.jugador.id
const bookings = [
  // B1: fuera del viejo rango de 16 a 23. Confirmada con seña pagada (B6).
  { id: 'de000000-0000-4000-8000-000000000010', user_id: jugador, court_id: CANCHA_1, booking_date: today, start_time: '10:00:00', end_time: '11:00:00', total_price: 15000, deposit_amount: 4500, deposit_method: 'mercadopago', payment_status: 'paid', status: 'confirmed', source: 'platform', cancelled_at: null, cancelled_reason: null },
  // B7: antes el listado la rotulaba «No Show».
  { id: 'de000000-0000-4000-8000-000000000016', user_id: jugador, court_id: CANCHA_2, booking_date: today, start_time: '16:00:00', end_time: '17:30:00', total_price: 18000, deposit_amount: 5400, deposit_method: 'transfer', payment_status: 'awaiting_verification', status: 'pending', source: 'platform', transfer_reported_at: now, cancelled_at: null, cancelled_reason: null },
  // B7 y B9: cancelada y reembolsada; su celda tiene que seguir libre.
  { id: 'de000000-0000-4000-8000-000000000021', user_id: jugador, court_id: CANCHA_1, booking_date: today, start_time: '21:00:00', end_time: '22:00:00', total_price: 15000, deposit_amount: 4500, deposit_method: 'mercadopago', payment_status: 'refunded', status: 'cancelled', source: 'platform', cancelled_at: now, cancelled_reason: null },
  // B7: no se presentó; la seña queda para el complejo.
  { id: 'de000000-0000-4000-8000-000000000099', user_id: jugador, court_id: CANCHA_2, booking_date: yesterday, start_time: '20:00:00', end_time: '21:30:00', total_price: 18000, deposit_amount: 5400, deposit_method: 'mercadopago', payment_status: 'paid', status: 'no_show', source: 'platform', cancelled_at: null, cancelled_reason: null },
]
await check(`Reservas de prueba (hoy ${today}, ayer ${yesterday})`, supabase.from('bookings').upsert(bookings, { onConflict: 'id' }))

await check(
  'Consentimiento cargado para el dueño y el jugador',
  supabase.from('profiles').update({ intl_transfer_consent_at: now }).in('id', [SEED_USERS.dueno.id, jugador])
)

const { data: venue } = await supabase.from('venues').select('name').eq('id', VENUE).single()
console.log(`\nListo. Complejo de prueba: ${venue?.name ?? VENUE}.`)
