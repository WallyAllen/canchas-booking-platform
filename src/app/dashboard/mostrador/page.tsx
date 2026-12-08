import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { formatPrice } from '@/lib/utils/currency'
import { addDays, isIsoDate, todayArgentina } from '@/lib/utils/dates'
import { CashForm } from '@/components/dashboard/operations/cash-forms'
import { BuffetProductForm, BuffetSaleForm, FrontDeskBookingForm, FrontDeskTeam } from '@/components/dashboard/operations/front-desk-forms'
import { OperationFilters, OPERATION_FIELD } from '@/components/dashboard/operations/operation-filters'
import { FrontDeskApp } from '@/components/dashboard/operations/front-desk-app'
import { VenueShare } from '@/components/dashboard/operations/venue-share'

const section = 'space-y-4 rounded-xl border bg-card p-4 sm:p-6'

export default async function FrontDeskPage({ searchParams }: {
  searchParams: { venue?: string; date?: string }
}) {
  const db = await createClient()
  const { data: venues, error } = await db.rpc('front_desk_venues')
  if (error) throw error
  const venue = searchParams.venue ? venues.find((item) => item.id === searchParams.venue) : venues[0]
  if (!venue) notFound()

  const today = todayArgentina()
  const lastDay = addDays(today, 90)
  const day = isIsoDate(searchParams.date) && searchParams.date >= today && searchParams.date <= lastDay
    ? searchParams.date : today
  const [slots, balances, products, team, cash, courts, publicVenue] = await Promise.all([
    db.rpc('front_desk_slots', { p_venue: venue.id, p_day: day }),
    db.rpc('cash_turns', { p_venue: venue.id, p_day: today }),
    db.from('venue_buffet_products').select('*').eq('venue_id', venue.id).order('name'),
    venue.is_owner ? db.rpc('front_desk_team', { p_venue: venue.id }) : null,
    db.rpc('front_desk_cash_open', { p_venue: venue.id }),
    db.from('courts').select('id,name').eq('venue_id', venue.id),
    venue.is_owner ? db.from('venues').select('is_active').eq('id', venue.id).maybeSingle() : null,
  ])
  for (const result of [slots, balances, products, team, cash, courts, publicVenue]) if (result?.error) throw result.error
  const unpaid = (balances.data ?? []).filter((turn) => turn.balance > 0)
  const courtNames = new Map(courts.data?.map((court) => [court.id, court.name]))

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
        <OperationFilters venue={venue.id} venues={venues}>
          <label className="grid gap-1 text-sm">Fecha del turno
            <input name="date" type="date" min={today} max={lastDay} defaultValue={day} className={OPERATION_FIELD} required />
          </label>
        </OperationFilters>
        <FrontDeskBookingForm key={`${venue.id}-${day}`} venue={venue.id} day={day} slots={slots.data ?? []} />
      </section>
      <section className={section} aria-labelledby="desk-balance">
        <h2 id="desk-balance" className="text-xl font-semibold">Cobrar turnos de hoy</h2>
        {!cash.data && <p>La caja de hoy está cerrada.</p>}
        {unpaid.length === 0 && <p>Sin turnos con saldo pendiente.</p>}
        {unpaid.length > 0 && <ul className="divide-y">
          {unpaid.map((turn) => (
            <li key={turn.booking_id ?? turn.fixed_turn_id} className="space-y-2 py-3">
              <p>{[turn.start_time.slice(0, 5), courtNames.get(turn.court_id), turn.client_name,
                turn.fixed_turn_id ? 'Turno fijo' : undefined].filter(Boolean).join(' · ')}</p>
              {cash.data ? <CashForm venue={venue.id} today={today} kind="balance" booking={turn.booking_id}
                fixed={turn.fixed_turn_id} occurrence={today} label={`Registrar cobro de ${formatPrice(turn.balance)}`} />
                : <p className="text-sm">Saldo {formatPrice(turn.balance)}</p>}
            </li>
          ))}
        </ul>}
      </section>
      <section className={section} aria-labelledby="desk-buffet">
        <h2 id="desk-buffet" className="text-xl font-semibold">Buffet</h2>
        {!products.data?.length && <p>Todavía no hay productos disponibles.</p>}
        {!!products.data?.length && <ul className="divide-y">
          {products.data.map((product) => (
            <li key={product.id} className="space-y-2 py-3">
              <p className="font-medium">{product.name} · {formatPrice(product.unit_price)}</p>
              <p className="text-sm">{product.stock === 0 ? 'Sin stock' : `Stock: ${product.stock}`}{!product.active && ' · Archivado'}</p>
              {cash.data && product.active && product.stock > 0 && <BuffetSaleForm venue={venue.id} day={today} product={product} />}
              {venue.is_owner && <details className="space-y-3">
                <summary className="cursor-pointer py-1 text-sm">Editar {product.name}</summary>
                <BuffetProductForm venue={venue.id} product={product} />
              </details>}
            </li>
          ))}
        </ul>}
        {venue.is_owner && <details className="space-y-3">
          <summary className="cursor-pointer py-1 text-sm font-medium text-primary">Nuevo producto</summary>
          <BuffetProductForm venue={venue.id} />
        </details>}
      </section>
      {venue.is_owner && <section className={section} aria-labelledby="desk-team">
        <h2 id="desk-team" className="text-xl font-semibold">Empleados</h2>
        <FrontDeskTeam venue={venue.id} employees={team?.data ?? []} />
      </section>}
      {publicVenue?.data?.is_active && <section className={section} aria-labelledby="desk-share">
        <h2 id="desk-share" className="text-xl font-semibold">Compartir el complejo</h2>
        <VenueShare venue={venue.id} siteUrl={process.env.NEXT_PUBLIC_APP_URL} />
      </section>}
    </div>
  )
}
