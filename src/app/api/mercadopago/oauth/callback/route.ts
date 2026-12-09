import { complexHref } from '@/lib/dashboard/venue-paths'
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import {
  exchangeCodeForTokens,
  saveVenueMpCredentials,
  verifyOAuthState,
} from '@/lib/mercadopago/oauth'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')
  const errorParam = url.searchParams.get('error')
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || url.origin

  if (!state) {
    return NextResponse.redirect(`${baseUrl}/dashboard/venue?mp_error=cancelled`)
  }

  const statePayload = verifyOAuthState(state)
  if (!statePayload) {
    return NextResponse.redirect(`${baseUrl}/dashboard/venue?mp_error=invalid_state`)
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user || user.id !== statePayload.userId) {
    return NextResponse.redirect(`${baseUrl}/login`)
  }

  // Re-verificar titularidad del complejo
  const { data: venue } = await supabase
    .from('venues')
    .select('id')
    .eq('id', statePayload.venueId)
    .eq('owner_id', user.id)
    .maybeSingle()

  if (!venue) {
    return NextResponse.redirect(`${baseUrl}/dashboard/venue?mp_error=forbidden`)
  }

  const profile = complexHref(venue.id, 'venue')
  if (errorParam || !code) {
    return NextResponse.redirect(`${baseUrl}${profile}?mp_error=cancelled`)
  }

  try {
    const tokens = await exchangeCodeForTokens(code)
    await saveVenueMpCredentials(venue.id, tokens)
    return NextResponse.redirect(`${baseUrl}${profile}?mp=connected`)
  } catch (err) {
    console.error('Error vinculando Mercado Pago en callback:', err)
    return NextResponse.redirect(`${baseUrl}${profile}?mp_error=token_exchange_failed`)
  }
}
