// Configuración compartida de los scripts de scripts/dev/.
//
// Usan la service role, así que se niegan a correr si NEXT_PUBLIC_SUPABASE_URL
// no apunta a un Supabase local: nunca deben tocar producción.

import { createClient } from '@supabase/supabase-js'

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]'])

function fail(message) {
  console.error(`\n✖ ${message}\n`)
  process.exit(1)
}

export function localSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !anonKey || !serviceRoleKey) {
    fail('Faltan NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY o SUPABASE_SERVICE_ROLE_KEY. Corré con --env-file=.env.local.')
  }

  const host = new URL(url).hostname
  if (!LOCAL_HOSTS.has(host)) {
    fail(`NEXT_PUBLIC_SUPABASE_URL apunta a "${host}". Estos scripts solo corren contra Supabase local (npx supabase start).`)
  }

  return { url, anonKey, serviceRoleKey }
}

export function localAdminClient() {
  const { url, serviceRoleKey } = localSupabaseConfig()
  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

/** Fecha aaaa-mm-dd de hoy en Argentina, igual que todayArgentina() de la app. */
export function todayArgentina() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date())
}

/** Usuarios de supabase/seed.sql. */
export const SEED_USERS = {
  dueno: { id: '00000000-0000-0000-0000-000000000002', email: 'admin@laredonda.com' },
  jugador: { id: '00000000-0000-0000-0000-000000000001', email: 'player@elpotrero.ar' },
}
