import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { addDays, isIsoDate, todayArgentina } from '@/lib/utils/dates'
import { dayOfWeekFromIsoDate } from '@/lib/utils/scheduleHours'
import { CourtBlocks } from '@/components/dashboard/schedule/court-blocks'
import { FixedTurns } from '@/components/dashboard/schedule/fixed-turns'
import { ManualBookingProvider, NewBookingButton } from '@/components/dashboard/schedule/manual-booking-modal'
import { ScheduleGrid } from '@/components/dashboard/schedule/schedule-grid'
import { ScheduleNavigation } from '@/components/dashboard/schedule/schedule-navigation'
import { RainRefunds } from '@/components/dashboard/schedule/rain-refunds'

export const dynamic = 'force-dynamic'

export default async function SchedulePage({
  searchParams,
}: {
  searchParams: { venue: string; date?: string; view?: string }
}) {
  const db = await createClient()
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user) redirect('/login')
  const { data: venue, error: venueError } = await db
    .from('venues')
    .select('id,courts(*)')
    .eq('owner_id', user.id)
    .eq('id', searchParams.venue)
    .maybeSingle()
  if (venueError) throw venueError
  if (!venue) notFound()
  const today = todayArgentina()
  const date = isIsoDate(searchParams.date) ? searchParams.date : today
  const weekly = searchParams.view !== 'day'
  const start = weekly ? addDays(date, -((dayOfWeekFromIsoDate(date) + 6) % 7)) : date
  const dates = Array.from({ length: weekly ? 7 : 1 }, (_, i) => addDays(start, i))
  const until = addDays(start, dates.length)
  const ids = venue.courts.map((c) => c.id)
  const [schedule, appointments, prices, blocks, refunds, fixedTurns] = await Promise.all([
    db.rpc('get_schedule_slots', { p_venue_id: venue.id, p_date: start, p_days: dates.length }),
    db
      .from('bookings')
      .select('id,court_id,booking_date,start_time,end_time,status,payment_status,manual_client_name')
      .in('court_id', ids)
      .gte('booking_date', start)
      .lt('booking_date', until)
      .order('start_time'),
    db.from('pricing_rules').select('*').in('court_id', ids),
    db
      .from('court_calendar_entries')
      .select('*')
      .in('court_id', ids)
      .is('booking_id', null)
      .lt('starts_at', until)
      .gt('ends_at', start)
      .order('starts_at'),
    db
      .from('bookings')
      .select('id,court_id,booking_date,start_time,deposit_amount,payment_status')
      .in('court_id', ids)
      .eq('status', 'cancelled')
      .eq('cancelled_reason', 'venue_rain')
      .in('payment_status', ['paid', 'awaiting_verification'])
      .order('booking_date'),
    db
      .from('fixed_court_turns')
      .select('*')
      .in('court_id', ids)
      .or(`ends_on.is.null,ends_on.gte.${start < today ? start : today}`)
      .order('starts_on')
      .order('start_time'),
  ])
  for (const result of [schedule, appointments, prices, blocks, refunds, fixedTurns]) if (result.error) throw result.error
  const rows = appointments.data ?? []
  const contacts = rows.length
    ? await db
        .from('venue_booking_contacts')
        .select('booking_id,full_name')
        .in(
          'booking_id',
          rows.map((b) => b.id),
        )
    : { data: [], error: null }
  if (contacts.error) throw contacts.error
  const names = new Map(contacts.data?.map((c) => [c.booking_id, c.full_name]))
  const bookings = rows.map((b) => ({ ...b, name: b.manual_client_name || names.get(b.id) || 'Reserva' }))
  return (
    <ManualBookingProvider
      courts={venue.courts}
      pricingRules={prices.data ?? []}
      currentDate={date}
      venueId={venue.id}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold">Calendario</h1>
          <NewBookingButton />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <nav aria-label="Vista del calendario" className="flex gap-2">
            {['day', 'week'].map((v) => (
              <Link
                key={v}
                aria-current={weekly === (v === 'week') ? 'page' : undefined}
                className="rounded-md border px-3 py-2 text-sm aria-[current=page]:bg-muted"
                href={`?date=${date}&view=${v}`}
              >
                {v === 'day' ? 'Día' : 'Semana'}
              </Link>
            ))}
          </nav>
          <ScheduleNavigation currentDate={date} weekly={weekly} />
        </div>
        <CourtBlocks courts={venue.courts} blocks={blocks.data ?? []} date={date} />
        <FixedTurns courts={venue.courts} turns={fixedTurns.data ?? []} date={date} />
        <RainRefunds bookings={refunds.data ?? []} courts={venue.courts} />
        <ScheduleGrid
          venueId={venue.id}
          today={today}
          dates={dates}
          courts={venue.courts}
          slots={schedule.data ?? []}
          bookings={bookings}
          fixedTurns={fixedTurns.data ?? []}
        />
      </div>
    </ManualBookingProvider>
  )
}
