import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseAnonKey) {
    // El middleware corre en cada request del matcher de abajo. Si estas
    // env vars faltan (p.ej. un deploy de Preview en Vercel sin las vars
    // habilitadas para ese entorno), no podemos saber quién es el usuario —
    // pero eso no debería tumbar el sitio entero con un 500 en cada página.
    // Fail closed solo en las rutas que requieren auth; el resto sigue andando.
    console.error('Middleware: faltan NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY')
    const { pathname } = request.nextUrl
    if (pathname.startsWith('/dashboard') || pathname.startsWith('/admin')) {
      const loginUrl = request.nextUrl.clone()
      loginUrl.pathname = '/login'
      loginUrl.search = ''
      loginUrl.searchParams.set('next', pathname + request.nextUrl.search)
      return NextResponse.redirect(loginUrl)
    }
    return supabaseResponse
  }

  const supabase = createServerClient(
    supabaseUrl,
    supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => request.cookies.set({ name, value, ...options }))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set({ name, value, ...options })
          )
        },
      },
    }
  )

  // refresh session if expired and check auth
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl

  // Protected routes check
  if (!user && (pathname.startsWith('/dashboard') || pathname.startsWith('/admin'))) {
    // URL rewrite/redirect to login
    const loginUrl = request.nextUrl.clone()
    loginUrl.pathname = '/login'
    loginUrl.search = ''
    loginUrl.searchParams.set('next', pathname + request.nextUrl.search)
    return NextResponse.redirect(loginUrl)
  }

  // [037] Interceptor de consentimiento de transferencia internacional
  // (cláusula 5.4). Cubre dos casos: cuentas que ya existían antes de este
  // flujo (nunca vieron la casilla de /login) y la cookie de consentimiento
  // que se pierde en el ida y vuelta del proveedor OAuth. Va después del
  // chequeo de arriba a propósito: sin sesión no hay nada que interceptar.
  if (user && !CONSENT_GATE_EXEMPT.has(pathname) && !pathname.startsWith('/api/')) {
    // Fail-open: si esta lectura extra falla, no tumbamos el sitio por eso —
    // el chequeo de auth de arriba, que sí falla cerrado, es lo que protege
    // de verdad. Esto es una pantalla legal, no un control de acceso.
    const { data: profile } = await supabase
      .from('profiles')
      .select('intl_transfer_consent_at, is_banned')
      .eq('id', user.id)
      .single()

    // [044] Un usuario baneado no puede loguearse en la práctica: cualquier
    // ruta que no sea pública lo manda a la pantalla de aviso. Va antes que el
    // consentimiento porque no tiene sentido pedirle a alguien baneado que
    // acepte una casilla legal para seguir usando algo que ya no puede usar.
    if (profile?.is_banned && pathname !== '/cuenta-suspendida') {
      const bannedUrl = request.nextUrl.clone()
      bannedUrl.pathname = '/cuenta-suspendida'
      return NextResponse.redirect(bannedUrl)
    }

    if (profile && !profile.is_banned && !profile.intl_transfer_consent_at) {
      const consentUrl = request.nextUrl.clone()
      consentUrl.pathname = '/consentimiento-transferencia'
      consentUrl.searchParams.set('redirect_to', pathname)
      return NextResponse.redirect(consentUrl)
    }
  }

  return supabaseResponse
}

const CONSENT_GATE_EXEMPT = new Set([
  '/login',
  '/callback',
  '/consentimiento-transferencia',
  '/cuenta-suspendida',
  '/terminos',
  '/privacidad',
  '/contacto',
  '/faq',
  '/arrepentimiento',
  '/baja-de-servicio',
  '/baja-de-servicio/confirmar',
])

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - images, public folder files
     */
    '/((?!_next/static|_next/image|favicon.ico|front-desk\\.webmanifest$|dashboard/front-desk-sw\\.js$|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
