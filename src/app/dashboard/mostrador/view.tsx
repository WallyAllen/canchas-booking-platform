import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import { dashboardVenues } from '@/lib/dashboard/venue-access'
import { addDays, isIsoDate, todayArgentina } from '@/lib/utils/dates'
import { FrontDeskApp } from '@/components/dashboard/operations/front-desk-app'
import { FrontDeskSettingsLink } from '@/components/dashboard/operations/front-desk-settings-link'
import { AgendaPanel, BalancesPanel, BuffetPanel, SettingsPanel } from './panels'

const section = 'space-y-4 rounded-xl border bg-card p-4 sm:p-6'

export default async function FrontDeskPage({ searchParams }: {
  searchParams: { venue: string; date?: string; manage?: string }
}) {
  const venue = (await dashboardVenues()).find(item => item.id === searchParams.venue)
  if (!venue) notFound()

  const today = todayArgentina()
  const lastDay = addDays(today, 90)
  const day = isIsoDate(searchParams.date) && searchParams.date >= today && searchParams.date <= lastDay
    ? searchParams.date : today
  const managing = searchParams.manage === '1'

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">Mostrador</h1>
        <p className="text-muted-foreground">{venue.name}</p>
        <FrontDeskApp publicKey={process.env.WEB_PUSH_PRIVATE_KEY && process.env.WEB_PUSH_SUBJECT
          ? process.env.WEB_PUSH_PUBLIC_KEY : undefined} />
      </header>
      <section className={section} aria-labelledby="desk-booking">
        <h2 id="desk-booking" className="text-xl font-semibold">Cargar turno</h2>
        <Suspense fallback={<p role="status">Cargando horarios…</p>}>
          <AgendaPanel venue={venue.id} today={today} lastDay={lastDay} day={day} />
        </Suspense>
      </section>
      <section className={section} aria-labelledby="desk-balance">
        <h2 id="desk-balance" className="text-xl font-semibold">Cobrar turnos de hoy</h2>
        <Suspense fallback={<p role="status">Cargando saldos…</p>}>
          <BalancesPanel venue={venue.id} today={today} />
        </Suspense>
      </section>
      <section className={section} aria-labelledby="desk-buffet">
        <h2 id="desk-buffet" className="text-xl font-semibold">Buffet</h2>
        <Suspense fallback={<p role="status">Cargando productos…</p>}>
          <BuffetPanel venue={venue.id} today={today} isOwner={venue.is_owner} />
        </Suspense>
      </section>
      {venue.is_owner && <section className={section} aria-labelledby="desk-settings">
        <h2 id="desk-settings" className="text-xl font-semibold">Administración del Mostrador</h2>
        <FrontDeskSettingsLink managing={managing} />
        {managing && <Suspense fallback={<p role="status">Cargando administración…</p>}>
          <SettingsPanel venue={venue.id} />
        </Suspense>}
      </section>}
    </div>
  )
}
