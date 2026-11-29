#!/usr/bin/env node
// Links de ingreso para probar la app contra Supabase LOCAL sin Google ni
// Facebook. No agrega rutas a la app: es un servidor aparte en otro puerto.
//
//   node --env-file=.env.local scripts/dev/login-links.mjs [--app http://localhost:3100] [--port 3999]
//
// Abrí http://localhost:3999/dueno o http://localhost:3999/jugador con la app
// corriendo (por defecto en http://localhost:3000).
//
// Por qué no alcanza un magic link común: generateLink devuelve un link que
// vuelve con la sesión en el fragmento (#access_token=…, flujo implícito), y el
// cliente de la app usa PKCE: /callback solo acepta ?code= y el cliente del
// navegador rechaza el fragmento («Not a valid PKCE flow url»).
//
// Entonces el script genera el magic link con la service role local, lo
// verifica acá con verifyOtp, y escribe la sesión en las mismas cookies que
// escribiría @supabase/ssr. Las cookies no distinguen puerto, así que las que
// pone esta página en localhost:3999 las lee la app en localhost:3000.

import { createServer } from 'node:http'
import { createServerClient } from '@supabase/ssr'
import { SEED_USERS, localAdminClient, localSupabaseConfig } from './local-supabase.mjs'

/** `--app http://localhost:3100` si la app no corre en el 3000. */
function argValue(flag) {
  const i = process.argv.indexOf(flag)
  return i === -1 ? undefined : process.argv[i + 1]
}

const PORT = Number(argValue('--port') ?? 3999)
const APP_URL = (argValue('--app') ?? 'http://localhost:3000').replace(/\/$/, '')

const { url, anonKey } = localSupabaseConfig()
const admin = localAdminClient()
// Mismo nombre que arma supabase-js: sb-<primer tramo del host>-auth-token.
const STORAGE_KEY = `sb-${new URL(url).hostname.split('.')[0]}-auth-token`

const ROLES = {
  dueno: { ...SEED_USERS.dueno, next: '/dashboard', label: 'Dueño de complejo' },
  jugador: { ...SEED_USERS.jugador, next: '/', label: 'Jugador' },
}

/** Genera el magic link, lo verifica y devuelve las cookies de sesión de @supabase/ssr. */
async function sessionCookies(email) {
  const { data, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email })
  if (error) throw new Error(`generateLink: ${error.message}`)

  const cookies = []
  const ssr = createServerClient(url, anonKey, {
    cookies: { getAll: () => [], setAll: (list) => cookies.push(...list) },
  })
  const { error: verifyError } = await ssr.auth.verifyOtp({
    type: 'magiclink',
    token_hash: data.properties.hashed_token,
  })
  if (verifyError) throw new Error(`verifyOtp: ${verifyError.message}`)
  if (cookies.length === 0) throw new Error('@supabase/ssr no devolvió cookies de sesión')
  return cookies
}

function page(title, body) {
  return `<!doctype html><html lang="es"><meta charset="utf-8"><title>${title}</title>
<body style="font-family:system-ui;max-width:40rem;margin:3rem auto;line-height:1.5">${body}</body></html>`
}

function loginPage(cookies, target) {
  const payload = JSON.stringify(cookies.map(({ name, value, options }) => ({ name, value, maxAge: options?.maxAge ?? 0 })))
    .replace(/</g, '\\u003c')
  return page('Ingresando…', `<p>Ingresando…</p><script>
const prefix = ${JSON.stringify(STORAGE_KEY)};
for (const pair of document.cookie.split('; ')) {
  const name = pair.split('=')[0];
  if (name.startsWith(prefix)) document.cookie = name + '=; path=/; max-age=0';
}
for (const c of ${payload}) {
  document.cookie = c.name + '=' + c.value + '; path=/; max-age=' + c.maxAge + '; SameSite=Lax';
}
location.replace(${JSON.stringify(target)});
</script>`)
}

const server = createServer(async (req, res) => {
  const role = new URL(req.url ?? '/', `http://localhost:${PORT}`).pathname.slice(1)
  const user = ROLES[role]

  if (!user) {
    const links = Object.entries(ROLES)
      .map(([key, u]) => `<li><a href="/${key}">${u.label}</a> (${u.email})</li>`)
      .join('')
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    res.end(page('Ingreso local', `<h1>Ingreso local</h1><p>Supabase: ${url}</p><ul>${links}</ul>`))
    return
  }

  try {
    const cookies = await sessionCookies(user.email)
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
    res.end(loginPage(cookies, `${APP_URL}${user.next}`))
    console.log(`→ sesión de ${user.email}`)
  } catch (error) {
    console.error(`✖ ${user.email}:`, error.message)
    res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' })
    res.end(`No se pudo generar la sesión: ${error.message}`)
  }
})

// Solo 127.0.0.1: estos links dan sesión de cualquier usuario del seed, así que
// no pueden quedar expuestos en la red. El navegador llega igual desde
// http://localhost:3999 (prueba ::1 y cae a 127.0.0.1).
server.listen(PORT, '127.0.0.1', () => {
  console.log(`Ingreso local en http://localhost:${PORT}`)
  for (const [key, u] of Object.entries(ROLES)) console.log(`  ${u.label}: http://localhost:${PORT}/${key}`)
  console.log(`La app tiene que estar en ${APP_URL}`)
})
