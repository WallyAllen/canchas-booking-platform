import { LiveEvents } from '@/components/dashboard/operations/live-events'
import { notFound, redirect } from 'next/navigation'
import { dashboardVenues } from '@/lib/dashboard/venue-access'
import { complexHref, isDashboardSection, type DashboardSection } from '@/lib/dashboard/venue-paths'
import Overview from '@/app/dashboard/view'
import Bookings from '@/app/dashboard/bookings/view'
import Cash from '@/app/dashboard/caja/view'
import Clients from '@/app/dashboard/clientes/view'
import Courts from '@/app/dashboard/courts/view'
import Statistics from '@/app/dashboard/estadisticas/view'
import Inbox from '@/app/dashboard/inbox/view'
import FrontDesk from '@/app/dashboard/mostrador/view'
import Reviews from '@/app/dashboard/reviews/view'
import Schedule from '@/app/dashboard/schedule/view'
import VenueProfile from '@/app/dashboard/venue/view'

const views = {
  '': Overview, bookings: Bookings, caja: Cash, clientes: Clients, courts: Courts,
  estadisticas: Statistics, inbox: Inbox, mostrador: FrontDesk, reviews: Reviews,
  schedule: Schedule, venue: VenueProfile,
} satisfies Record<DashboardSection, unknown>

export default async function ComplexPage({ params, searchParams }: {
  params: { venueId: string; section?: string[] }
  searchParams: Record<string, string | string[] | undefined>
}) {
  const section = params.section?.[0] ?? ''
  if ((params.section?.length ?? 0) > 1 || !isDashboardSection(section)) notFound()
  const venue = (await dashboardVenues()).find(item => item.id === params.venueId)
  if (!venue) notFound()
  if (!venue.is_owner && !section) redirect(complexHref(venue.id, 'mostrador'))
  if (!venue.is_owner && section !== 'mostrador') notFound()
  const View = views[section]
  const query = Object.fromEntries(Object.entries(searchParams)
    .filter((entry): entry is [string, string] => typeof entry[1] === 'string'))
  return <div key={venue.id} className="space-y-6">
    {venue.is_owner && <LiveEvents venues={[venue]} section={section} />}
    <View searchParams={{ ...query, venue: venue.id }} />
  </div>
}
