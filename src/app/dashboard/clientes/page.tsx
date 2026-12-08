import Link from 'next/link'
import { z } from 'zod'
import { operationVenue } from '@/lib/booking/dailyOperations'
import { AssignTurnForm, ClientHistory, ClientRecordForm } from '@/components/dashboard/operations/client-record'
import { OPERATION_FIELD, OperationFilters } from '@/components/dashboard/operations/operation-filters'

const uuid = z.string().uuid()

export default async function ClientsPage({ searchParams }: {
  searchParams: { venue?: string; client?: string; player?: string; q?: string }
}) {
  const { db, venue, venues } = await operationVenue(searchParams.venue)
  const query = typeof searchParams.q === 'string' ? searchParams.q.trim().slice(0, 120) : ''
  const clientId = uuid.safeParse(searchParams.client).data
  const playerId = clientId ? undefined : uuid.safeParse(searchParams.player).data
  const courtIds = venue.courts.map((c) => c.id)
  const base = `/dashboard/clientes?venue=${venue.id}&q=${encodeURIComponent(query)}`
  const [manual, online, selectedManual, selectedOnline, notes] = await Promise.all([
    db.from('venue_clients').select('id,name,phone').eq('venue_id', venue.id).is('player_id', null).order('name'),
    db.rpc('venue_player_contacts', { p_venue: venue.id, p_query: query }),
    clientId ? db.from('venue_clients').select('*').eq('venue_id', venue.id).is('player_id', null).eq('id', clientId).maybeSingle() : null,
    playerId ? db.rpc('venue_player_contacts', { p_venue: venue.id, p_player: playerId }).maybeSingle() : null,
    playerId ? db.from('venue_clients').select('notes').eq('venue_id', venue.id).eq('player_id', playerId).maybeSingle() : null,
  ])
  for (const result of [manual, online, selectedManual, selectedOnline, notes]) if (result?.error) throw result.error
  const contact = selectedManual?.data ?? selectedOnline?.data
  const [history, manualTurns, fixedTurns] = await Promise.all([
    contact ? db.rpc('venue_client_history', { p_venue: venue.id, p_client: selectedManual?.data?.id, p_player: selectedOnline?.data?.player_id }) : null,
    selectedManual?.data && courtIds.length ? db.from('bookings').select('id,booking_date,start_time,manual_client_name')
      .eq('source', 'manual').in('court_id', courtIds).order('booking_date', { ascending: false }).limit(100) : null,
    selectedManual?.data && courtIds.length ? db.from('fixed_court_turns').select('id,starts_on,start_time,client_name')
      .in('court_id', courtIds).order('starts_on', { ascending: false }).limit(100) : null,
  ])
  for (const result of [history, manualTurns, fixedTurns]) if (result?.error) throw result.error
  const manualClients = (manual.data ?? []).filter((c) =>
    c.name?.toLocaleLowerCase('es').includes(query.toLocaleLowerCase('es')) || c.phone?.includes(query))
  const playerClients = [...(online.data ?? [])].sort((a, b) => (a.full_name ?? '').localeCompare(b.full_name ?? '', 'es'))

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Clientes</h1>
      <OperationFilters venue={venue.id} venues={venues}>
        <label className="grid gap-1 text-sm">Buscar cliente
          <input name="q" type="search" placeholder="Nombre o teléfono" defaultValue={query} className={OPERATION_FIELD} />
        </label>
      </OperationFilters>
      <div className="grid gap-4 xl:grid-cols-[minmax(15rem,1fr)_minmax(0,2fr)]">
        <section className="space-y-4 rounded-xl border bg-card p-4">
          <details className="space-y-3">
            <summary className="cursor-pointer font-semibold">Nuevo cliente manual</summary>
            <ClientRecordForm venue={venue.id} />
          </details>
          {!manualClients.length && !playerClients.length && <p className="text-sm text-muted-foreground">Sin clientes para mostrar.</p>}
          <ul className="divide-y">
            {manualClients.map((c) => (
              <li key={c.id}><Link className="block py-2 text-primary underline" href={`${base}&client=${c.id}`} aria-current={clientId === c.id ? 'true' : undefined}>
                {c.name} <span className="text-sm text-muted-foreground">· Manual</span>
              </Link></li>
            ))}
            {playerClients.map((c) => (
              <li key={c.player_id}><Link className="block py-2 text-primary underline" href={`${base}&player=${c.player_id}`} aria-current={playerId === c.player_id ? 'true' : undefined}>
                {c.full_name || 'Jugador sin nombre'} <span className="text-sm text-muted-foreground">· Online</span>
              </Link></li>
            ))}
          </ul>
        </section>
        {contact && (
          <section key={clientId ?? playerId} className="min-w-0 space-y-5 rounded-xl border bg-card p-4">
            <header>
              <h2 className="text-xl font-semibold">{selectedManual?.data?.name ?? selectedOnline?.data?.full_name ?? 'Jugador sin nombre'}</h2>
              <p className="text-sm">{contact.phone || 'Sin teléfono registrado'}</p>
            </header>
            <details className="space-y-3">
              <summary className="cursor-pointer font-medium">Editar ficha</summary>
              <ClientRecordForm venue={venue.id} client={selectedManual?.data?.id} player={selectedOnline?.data?.player_id}
                name={selectedManual?.data?.name} phone={contact.phone} notes={selectedManual?.data?.notes ?? notes?.data?.notes} />
            </details>
            {selectedManual?.data && (
              <>
                <AssignTurnForm client={selectedManual.data.id} type="booking" turns={(manualTurns?.data ?? []).map((t) => ({
                  id: t.id, label: `${t.booking_date} ${t.start_time.slice(0, 5)} · ${t.manual_client_name ?? 'Reserva manual'}`,
                }))} />
                <AssignTurnForm client={selectedManual.data.id} type="fixed" turns={(fixedTurns?.data ?? []).map((t) => ({
                  id: t.id, label: `${t.client_name} · Desde ${t.starts_on} ${t.start_time.slice(0, 5)}`,
                }))} />
                <p className="text-sm text-muted-foreground">El historial de turnos fijos muestra los últimos 90 días.</p>
              </>
            )}
            <ClientHistory entries={history?.data ?? []} />
          </section>
        )}
      </div>
    </div>
  )
}
