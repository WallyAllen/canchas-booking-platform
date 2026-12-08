import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseEnv } from 'node:util'
import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

/**
 * RLS real de `public.bookings` (migración 049), contra el Supabase LOCAL.
 *
 * Los demás tests de test/integration/ mockean Supabase, y con un mock no se
 * puede probar una policy. Este le pega a la base local con sesiones reales de
 * los usuarios del seed, igual que un atacante con su token haría POST a
 * /rest/v1/bookings.
 *
 * Huecos que fija:
 *  - Antes de la 049, cualquier usuario logueado podía insertar una reserva
 *    `confirmed`/`paid` con `total_price = 0`: la policy de 002 solo exigía
 *    `user_id = auth.uid()` y protect_booking_fields es BEFORE UPDATE.
 *  - El jugador podía escribir `mp_payment_id` (en el insert y en el update de
 *    su reserva). cancelBooking reembolsa el TOTAL de ese pago con el token del
 *    complejo: copiar el id de un pago propio en otra reserva y cancelarla
 *    devolvía la plata y dejaba la reserva original paga.
 *
 * Se saltea si faltan las variables o si Supabase local no responde
 * (`npx supabase start`), y se niega a correr si la URL no es 127.0.0.1 /
 * localhost: usa la service role. Las variables salen de process.env o, si
 * faltan, de .env.local.
 *
 *   npx supabase db reset   # aplica 001–049 y seed.sql
 *   npx vitest run test/integration/rls-bookings-insert.test.ts
 */

type Client = SupabaseClient<Database>

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]'])

/** Usuarios y datos de supabase/seed.sql. */
const JUGADOR = { id: '00000000-0000-0000-0000-000000000001', email: 'player@elpotrero.ar' }
const DUENO = { id: '00000000-0000-0000-0000-000000000002', email: 'admin@laredonda.com' }
const PLATFORM_ADMIN_ID = '00000000-0000-0000-0000-000000000003'
const LA_REDONDA = '11111111-1111-1111-1111-111111111111'
const CANCHA_DEL_DUENO = 'aaaa1111-aaaa-1111-aaaa-1111aaaa1111'

/** Complejo de otro dueño, creado y borrado por el test. */
const COMPLEJO_AJENO = '04900000-0000-0000-0000-000000000001'
const CANCHA_AJENA = '04900000-0000-0000-0000-000000000002'

/** Fecha lejana para no chocar con el seed ni con los datos del panel. */
const FECHA = '2099-12-31'

interface LocalConfig {
  url: string
  anonKey: string
  serviceRoleKey: string
}

/** process.env manda; si falta algo, se completa con .env.local sin tocar process.env. */
function readEnv(): Record<string, string | undefined> {
  const file = resolve(process.cwd(), '.env.local')
  const fromFile = existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {}
  return { ...fromFile, ...process.env }
}

/** Variables y host. Sincrónico, para decidir el skip al recolectar los tests. */
function localSupabase(): LocalConfig | { skip: string } {
  const env = readEnv()
  const url = env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !anonKey || !serviceRoleKey) {
    return { skip: 'faltan NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY o SUPABASE_SERVICE_ROLE_KEY' }
  }

  let host: string
  try {
    host = new URL(url).hostname
  } catch {
    return { skip: `NEXT_PUBLIC_SUPABASE_URL no es una URL válida` }
  }
  if (!LOCAL_HOSTS.has(host)) {
    return { skip: `NEXT_PUBLIC_SUPABASE_URL apunta a "${host}"; este test solo corre contra Supabase local` }
  }

  return { url, anonKey, serviceRoleKey }
}

/** null si responde; si no, el motivo para saltear. */
async function offlineReason({ url, anonKey }: LocalConfig): Promise<string | null> {
  try {
    const res = await fetch(`${url}/auth/v1/health`, {
      headers: { apikey: anonKey },
      signal: AbortSignal.timeout(2000),
    })
    return res.ok ? null : `Supabase local respondió ${res.status}`
  } catch {
    return `Supabase local no responde en ${url} (npx supabase start)`
  }
}

const local = localSupabase()
const config = 'skip' in local ? null : local
// Va en el nombre del describe: vitest no muestra los console.* de un archivo salteado.
const suiteName = 'skip' in local
  ? `RLS de bookings (049): salteado, ${local.skip}`
  : 'RLS de bookings (049) contra Supabase local'

function requireConfig(): LocalConfig {
  if (!config) throw new Error('Supabase local no configurado')
  return config
}

function anonClient(): Client {
  const { url, anonKey } = requireConfig()
  return createClient<Database>(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
}

function adminClient(): Client {
  const { url, serviceRoleKey } = requireConfig()
  return createClient<Database>(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
}

/** Sesión real de un usuario del seed: magic link con la service role y verifyOtp con un cliente anon. */
async function signedInAs(admin: Client, email: string): Promise<Client> {
  const { data, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email })
  if (error) throw error
  const client = anonClient()
  const { error: verifyError } = await client.auth.verifyOtp({
    type: 'magiclink',
    token_hash: data.properties.hashed_token,
  })
  if (verifyError) throw verifyError
  return client
}

/** Borra todo lo que crea el test. Corre antes y después, por si una corrida anterior se cortó a mitad. */
async function cleanup(admin: Client) {
  // Las reseñas caen en cascada al borrar la reserva (001).
  await admin.from('bookings').delete().eq('booking_date', FECHA)
  await admin.from('venues').delete().eq('id', COMPLEJO_AJENO)
}

describe.skipIf(config === null)(suiteName, () => {
  let admin: Client
  let jugador: Client
  let dueno: Client
  /** Reserva pendiente del jugador, creada por service_role como createPendingBooking. */
  let reservaPendiente: string
  /** Reserva completada del jugador, para la regresión de reseñas (024/046). */
  let reservaCompletada: string
  /** Variables locales pero Supabase apagado: se saltean los tests en vez de fallar. */
  let offline: string | null = null

  beforeAll(async () => {
    offline = await offlineReason(requireConfig())
    if (offline) return

    admin = adminClient()
    await cleanup(admin)

    const { error: venueError } = await admin.from('venues').insert({
      id: COMPLEJO_AJENO,
      owner_id: PLATFORM_ADMIN_ID,
      name: 'Complejo ajeno (test 049)',
      address: 'Calle 1 e/ 2 y 3',
    })
    if (venueError) throw venueError
    const { error: courtError } = await admin.from('courts').insert({
      id: CANCHA_AJENA,
      venue_id: COMPLEJO_AJENO,
      name: 'Cancha ajena',
      type: 'F5',
      surface: 'sintetico',
    })
    if (courtError) throw courtError

    const { data: pendiente, error: pendienteError } = await admin.from('bookings').insert({
      user_id: JUGADOR.id,
      court_id: CANCHA_DEL_DUENO,
      booking_date: FECHA,
      start_time: '16:00:00',
      end_time: '17:00:00',
      total_price: 15000,
      deposit_amount: 4500,
      deposit_method: 'mercadopago',
      payment_status: 'pending',
      status: 'pending',
    }).select('id').single()
    if (pendienteError) throw pendienteError
    reservaPendiente = pendiente.id

    const { data: completada, error: completadaError } = await admin.from('bookings').insert({
      user_id: JUGADOR.id,
      court_id: CANCHA_DEL_DUENO,
      booking_date: FECHA,
      start_time: '17:00:00',
      end_time: '18:00:00',
      total_price: 15000,
      deposit_amount: 4500,
      deposit_method: 'mercadopago',
      payment_status: 'paid',
      status: 'completed',
    }).select('id').single()
    if (completadaError) throw completadaError
    reservaCompletada = completada.id

    jugador = await signedInAs(admin, JUGADOR.email)
    dueno = await signedInAs(admin, DUENO.email)
  })

  beforeEach((ctx) => {
    if (offline) ctx.skip(offline)
  })

  afterAll(async () => {
    if (admin) await cleanup(admin)
  })

  /** Lo que haya quedado en la base para ese horario, visto con service_role. */
  async function filaEn(courtId: string, startTime: string) {
    const { data } = await admin.from('bookings')
      .select('id, status, payment_status, source')
      .eq('court_id', courtId)
      .eq('booking_date', FECHA)
      .eq('start_time', startTime)
      .maybeSingle()
    return data
  }

  describe('INSERT', () => {
    it('el jugador NO puede insertar una reserva confirmed/paid a precio 0 (sin pasar por Mercado Pago)', async () => {
      const { data, error } = await jugador.from('bookings').insert({
        user_id: JUGADOR.id,
        court_id: CANCHA_DEL_DUENO,
        booking_date: FECHA,
        start_time: '10:00:00',
        end_time: '11:00:00',
        total_price: 0,
        deposit_amount: 0,
        payment_status: 'paid',
        status: 'confirmed',
      }).select('id')

      expect(error?.code).toBe('42501')
      expect(data).toBeNull()
      expect(await filaEn(CANCHA_DEL_DUENO, '10:00:00')).toBeNull()
    })

    it('el jugador sigue pudiendo crear su reserva temporal pending (booking/[courtId]/page.tsx)', async () => {
      // Mismo payload que la página de reserva.
      const { data, error } = await jugador.from('bookings').insert({
        user_id: JUGADOR.id,
        court_id: CANCHA_DEL_DUENO,
        booking_date: FECHA,
        start_time: '11:00:00',
        end_time: '12:00:00',
        total_price: 15000,
        payment_status: 'pending',
        status: 'pending',
      }).select('id').single()

      expect(error).toBeNull()
      expect(data?.id).toBeTruthy()
    })

    it('el jugador NO puede insertar una reserva pending con el mp_payment_id de otro pago', async () => {
      const { error } = await jugador.from('bookings').insert({
        user_id: JUGADOR.id,
        court_id: CANCHA_DEL_DUENO,
        booking_date: FECHA,
        start_time: '12:00:00',
        end_time: '13:00:00',
        total_price: 15000,
        payment_status: 'pending',
        status: 'pending',
        mp_payment_id: 'pago-de-otra-reserva',
      })

      expect(error?.code).toBe('42501')
      expect(await filaEn(CANCHA_DEL_DUENO, '12:00:00')).toBeNull()
    })

    it('el jugador NO puede cargar una reserva manual', async () => {
      const { error } = await jugador.from('bookings').insert({
        user_id: JUGADOR.id,
        court_id: CANCHA_DEL_DUENO,
        booking_date: FECHA,
        start_time: '13:00:00',
        end_time: '14:00:00',
        total_price: 0,
        deposit_amount: 0,
        deposit_method: 'cash',
        payment_status: 'pending',
        status: 'confirmed',
        source: 'manual',
      })

      expect(error?.code).toBe('42501')
      expect(await filaEn(CANCHA_DEL_DUENO, '13:00:00')).toBeNull()
    })

    it('el dueño SÍ puede cargar una reserva manual en su cancha (createManualBooking)', async () => {
      // Mismo payload que src/app/dashboard/schedule/actions.ts.
      const { data, error } = await dueno.from('bookings').insert({
        user_id: DUENO.id,
        court_id: CANCHA_DEL_DUENO,
        booking_date: FECHA,
        start_time: '14:00:00',
        end_time: '15:00:00',
        total_price: 15000,
        deposit_amount: 0,
        deposit_method: 'cash',
        payment_status: 'pending',
        status: 'confirmed',
        source: 'manual',
        manual_client_name: 'Cliente de mostrador',
      }).select('id').single()

      expect(error).toBeNull()
      expect(data?.id).toBeTruthy()
    })

    it('el dueño NO puede cargar una reserva manual en una cancha de otro complejo', async () => {
      const { error } = await dueno.from('bookings').insert({
        user_id: DUENO.id,
        court_id: CANCHA_AJENA,
        booking_date: FECHA,
        start_time: '15:00:00',
        end_time: '16:00:00',
        total_price: 0,
        deposit_amount: 0,
        deposit_method: 'cash',
        payment_status: 'paid',
        status: 'confirmed',
        source: 'manual',
        manual_client_name: 'Cliente de mostrador',
      })

      expect(error?.code).toBe('42501')
      expect(await filaEn(CANCHA_AJENA, '15:00:00')).toBeNull()
    })
  })

  describe('UPDATE de campos de cobro por el jugador', () => {
    it('el jugador NO puede poner en su reserva el mp_payment_id de otro pago', async () => {
      const { error } = await jugador.from('bookings')
        .update({ mp_payment_id: 'pago-de-otra-reserva' })
        .eq('id', reservaPendiente)

      expect(error?.message).toMatch(/Unauthorized/)
      const { data } = await admin.from('bookings').select('mp_payment_id').eq('id', reservaPendiente).single()
      expect(data?.mp_payment_id).toBeNull()
    })

    it('el jugador NO puede cambiar el deposit_method de su reserva', async () => {
      const { error } = await jugador.from('bookings')
        .update({ deposit_method: 'transfer' })
        .eq('id', reservaPendiente)

      expect(error?.message).toMatch(/Unauthorized/)
      const { data } = await admin.from('bookings').select('deposit_method').eq('id', reservaPendiente).single()
      expect(data?.deposit_method).toBe('mercadopago')
    })
  })

  describe('regresiones: 038 (contactos) y 024/046 (reseñas)', () => {
    it('038: el dueño sigue viendo el contacto del jugador; el jugador no ve contactos', async () => {
      const comoDueno = await dueno.from('venue_booking_contacts')
        .select('booking_id, venue_id, full_name')
        .eq('booking_id', reservaPendiente)
      expect(comoDueno.error).toBeNull()
      expect(comoDueno.data).toHaveLength(1)
      expect(comoDueno.data?.[0]?.venue_id).toBe(LA_REDONDA)

      const comoJugador = await jugador.from('venue_booking_contacts')
        .select('booking_id')
        .eq('booking_id', reservaPendiente)
      expect(comoJugador.error).toBeNull()
      expect(comoJugador.data).toHaveLength(0)
    })

    it('024: el jugador NO puede reseñar una reserva que no está completada', async () => {
      const { error } = await jugador.from('reviews').insert({
        user_id: JUGADOR.id,
        venue_id: LA_REDONDA,
        booking_id: reservaPendiente,
        rating: 5,
      })
      expect(error?.code).toBe('42501')
    })

    it('024/046: el jugador sigue pudiendo reseñar una reserva completada y la reseña es pública', async () => {
      const { data: review, error } = await jugador.from('reviews').insert({
        user_id: JUGADOR.id,
        venue_id: LA_REDONDA,
        booking_id: reservaCompletada,
        rating: 4,
        comment: 'Reseña del test 049',
      }).select('id').single()
      expect(error).toBeNull()

      const publica = await anonClient().from('public_venue_reviews')
        .select('id, venue_id')
        .eq('id', review?.id ?? '')
      expect(publica.error).toBeNull()
      expect(publica.data).toEqual([{ id: review?.id, venue_id: LA_REDONDA }])
    })
  })
})
