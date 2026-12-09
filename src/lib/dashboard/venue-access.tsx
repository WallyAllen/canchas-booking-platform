import { cache } from 'react'
import { cookies } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { complexHref, complexSection, LAST_COMPLEX, type DashboardSection } from './venue-paths'

type Search = Record<string, string | string[] | undefined>

export const dashboardVenues = cache(async () => {
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) redirect('/login?redirect_to=/dashboard')
  const { data, error } = await db.rpc('front_desk_venues')
  if (error) throw error
  return data
})

export function legacyDashboardPage(section: DashboardSection) {
  return async function LegacyDashboardPage({ searchParams = {} }: { searchParams?: Search }) {
    const venues = await dashboardVenues()
    const explicit = searchParams.venue
    const eligible = section && section !== 'mostrador' ? venues.filter(v => v.is_owner) : venues
    const venue = explicit !== undefined ? eligible.find(item => item.id === explicit)
      : eligible.find(item => item.id === cookies().get(LAST_COMPLEX)?.value)
        ?? (eligible.length === 1 ? eligible[0] : undefined)
    if (explicit !== undefined && !venue) notFound()
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries(searchParams)) {
      if (key !== 'venue' && typeof value === 'string') query.set(key, value)
    }
    const suffix = query.size ? `?${query}` : ''
    if (venue) redirect(complexHref(venue.id, complexSection(section, venue.is_owner)) + suffix)
    if (!eligible.length && section) redirect('/dashboard')
    return (
      <section className="space-y-4">
        <h1 className="text-3xl font-bold">{eligible.length ? 'Elegí un complejo' : 'Todavía no tenés un complejo'}</h1>
        {eligible.length ? (
          <ul className="space-y-2">
            {eligible.map(item => <li key={item.id}>
              <a className="inline-block rounded-md border px-4 py-3 hover:bg-muted" href={complexHref(item.id, complexSection(section, item.is_owner)) + suffix}>
                {item.name}{item.is_owner ? '' : ' · Mostrador'}
              </a>
            </li>)}
          </ul>
        ) : <a className="text-primary underline" href="/dashboard/venue/new">Crear mi primer complejo</a>}
      </section>
    )
  }
}
