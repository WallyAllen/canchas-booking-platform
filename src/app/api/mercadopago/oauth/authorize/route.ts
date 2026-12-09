import { complexHref } from '@/lib/dashboard/venue-paths'
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import {
  buildMercadoPagoAuthorizeUrl,
  createOAuthState,
  isMercadoPagoOAuthConfigured,
} from '@/lib/mercadopago/oauth'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const venueId = url.searchParams.get('venueId')
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || url.origin

  if (!venueId) {
    return NextResponse.redirect(`${baseUrl}/dashboard/venue?mp_error=missing_venue`)
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.redirect(`${baseUrl}/login`)
  }

  // Verificar que el usuario logueado sea efectivamente el dueño de este complejo
  const { data: venue } = await supabase
    .from('venues')
    .select('id, owner_id')
    .eq('id', venueId)
    .eq('owner_id', user.id)
    .maybeSingle()

  if (!venue) {
    return NextResponse.redirect(`${baseUrl}/dashboard/venue?mp_error=forbidden`)
  }

  if (process.env.NODE_ENV === 'production' && !isMercadoPagoOAuthConfigured()) {
    return NextResponse.redirect(`${baseUrl}${complexHref(venue.id, 'venue')}?mp_error=not_configured`)
  }
  const state = createOAuthState(venue.id, user.id)
  const authorizeUrl = buildMercadoPagoAuthorizeUrl(state)

  return NextResponse.redirect(authorizeUrl)
}
