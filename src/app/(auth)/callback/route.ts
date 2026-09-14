import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { PENDING_CONSENT_COOKIE, parsePendingConsent } from '@/lib/legal/pending-consent'
import { clientIpFrom, recordPendingConsent } from '@/lib/legal/record-consent'

/**
 * `next` llega desde la URL, así que lo controla quien arme el link.
 *
 * Concatenar `${origin}${next}` a mano era explotable: con `next=@evil.com` el
 * string queda `https://reservaya.app@evil.com`, donde `reservaya.app` es el
 * userinfo y el host real es `evil.com` — un open redirect desde un dominio en
 * el que el usuario ya confía y acaba de autenticarse.
 *
 * Resolver contra `origin` con el parser de URL en vez de pegar strings tapa esa
 * familia entera: `//evil.com`, `https://evil.com`, `/\evil.com` y `@evil.com`
 * terminan todos con un origin distinto al nuestro. Solo se devuelve la parte
 * relativa, y ante cualquier cosa rara se cae a la home.
 */
function resolveSafeNext(rawNext: string | null, origin: string): string {
  if (!rawNext) return '/'
  try {
    const target = new URL(rawNext, origin)
    if (target.origin !== origin) return '/'
    return `${target.pathname}${target.search}${target.hash}`
  } catch {
    return '/'
  }
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = resolveSafeNext(searchParams.get('next'), origin)

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error) {
      const response = NextResponse.redirect(new URL(next, origin))

      // La casilla es el acto visible; esto es la prueba (cláusula 5.4). El
      // estado viajó en una cookie porque el proveedor OAuth hizo una
      // navegación nueva de vuelta acá — no hay React state que sobreviva eso.
      const cookieStore = await cookies()
      const pendingConsent = parsePendingConsent(cookieStore.get(PENDING_CONSENT_COOKIE)?.value)
      response.cookies.delete(PENDING_CONSENT_COOKIE)

      if (pendingConsent) {
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
          await recordPendingConsent({
            userId: user.id,
            consent: pendingConsent,
            ip: clientIpFrom(request.headers),
            userAgent: request.headers.get('user-agent'),
          })
        }
      }

      return response
    } else {
      console.error('Auth callback error:', error)
    }
  }

  // Redirect to login with error
  return NextResponse.redirect(`${origin}/login?error=auth`)
}
