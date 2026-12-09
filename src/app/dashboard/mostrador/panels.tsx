import { createClient } from '@/lib/supabase/server'
import { formatPrice } from '@/lib/utils/currency'
import { FrontDeskAgenda } from '@/components/dashboard/operations/front-desk-agenda'
import { BuffetProductForm, BuffetSaleForm, FrontDeskTeam } from '@/components/dashboard/operations/front-desk-forms'
import { VenueShare } from '@/components/dashboard/operations/venue-share'

export async function AgendaPanel({ venue, today, lastDay, day, isOwner }: {
  venue: string
  today: string
  lastDay: string
  day: string
  isOwner: boolean
}) {
  const db = await createClient()
  const { data, error } = await db.rpc('front_desk_agenda', { p_venue: venue, p_day: day })
  if (error) {
    console.error('Horarios del mostrador', error.code)
    return <p role="status">No se pudieron cargar los horarios. Volvé a abrir el Mostrador para intentar de nuevo.</p>
  }
  return <FrontDeskAgenda venue={venue} today={today} lastDay={lastDay} initialDay={day} initialSlots={data} isOwner={isOwner} />
}

export async function BuffetPanel({ venue, today, isOwner }: { venue: string; today: string; isOwner: boolean }) {
  const db = await createClient()
  const [products, cash] = await Promise.all([
    db.from('venue_buffet_products').select('*').eq('venue_id', venue).order('name'),
    db.rpc('front_desk_cash_open', { p_venue: venue }),
  ])
  const error = products.error ?? cash.error
  if (error) {
    console.error('Buffet del mostrador', error.code)
    return <p role="status">No se pudo cargar el buffet.</p>
  }
  return (
    <>
      {!products.data?.length && <p>Todavía no hay productos disponibles.</p>}
      {!!products.data?.length && <ul className="divide-y">
        {products.data.map(product => (
          <li key={product.id} className="space-y-2 py-3">
            <p className="font-medium">{product.name} · {formatPrice(product.unit_price)}</p>
            <p className="text-sm">{product.stock === 0 ? 'Sin stock' : `Stock: ${product.stock}`}{!product.active && ' · Archivado'}</p>
            {cash.data && product.active && product.stock > 0 && <BuffetSaleForm venue={venue} day={today} product={product} />}
            {isOwner && <details className="space-y-3">
              <summary className="cursor-pointer py-1 text-sm">Editar {product.name}</summary>
              <BuffetProductForm venue={venue} product={product} />
            </details>}
          </li>
        ))}
      </ul>}
      {isOwner && <details className="space-y-3">
        <summary className="cursor-pointer py-1 text-sm font-medium text-primary">Nuevo producto</summary>
        <BuffetProductForm venue={venue} />
      </details>}
    </>
  )
}

export async function SettingsPanel({ venue }: { venue: string }) {
  const db = await createClient()
  const [team, publicVenue] = await Promise.all([
    db.rpc('front_desk_team', { p_venue: venue }),
    db.from('venues').select('is_active').eq('id', venue).maybeSingle(),
  ])
  const error = team.error ?? publicVenue.error
  if (error) {
    console.error('Administración del mostrador', error.code)
    return <p role="status">No se pudo cargar la administración del Mostrador.</p>
  }
  return (
    <>
      <h3 className="font-semibold">Empleados</h3>
      <FrontDeskTeam venue={venue} employees={team.data ?? []} />
      {publicVenue.data?.is_active && <>
        <h3 className="font-semibold">Compartir el complejo</h3>
        <VenueShare venue={venue} siteUrl={process.env.NEXT_PUBLIC_APP_URL} />
      </>}
    </>
  )
}
