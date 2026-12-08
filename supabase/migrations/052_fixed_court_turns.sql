-- SECURITY_REVIEW
-- Owners alone can read client names and change their series. Public availability
-- returns only slot occupancy. All claims on a court serialize before checking
-- overlaps with bookings, closures and other series.
-- Rollback: restore get_schedule_slots from 051, drop the calendar trigger and
-- the fixed-turn functions (including helpers), then drop fixed_court_turns.
begin;

create table if not exists public.fixed_court_turns (
  id uuid primary key default gen_random_uuid(),
  court_id uuid not null references public.courts on delete cascade,
  starts_on date not null check (starts_on between date '0001-01-01' and date '9999-12-31'),
  ends_on date check (ends_on between date '0001-01-01' and date '9999-12-31'),
  start_time time not null check (start_time < time '24:00'),
  duration_minutes integer not null check (duration_minutes between 1 and 1440),
  client_name text not null check (char_length(btrim(client_name)) between 1 and 120),
  price numeric(10,2) not null check (price between 0 and 99999999.99),
  skipped_on date[] not null default '{}',
  cancelled_at timestamptz
);
alter table public.fixed_court_turns enable row level security;
drop policy if exists owners_read_fixed_turns on public.fixed_court_turns;
create policy owners_read_fixed_turns on public.fixed_court_turns for select to authenticated using (
  exists (select from public.courts c join public.venues v on v.id = c.venue_id
    join public.profiles p on p.id = v.owner_id
    where c.id = fixed_court_turns.court_id and p.id = auth.uid() and p.role in ('venue_admin','platform_admin'))
);
revoke all on public.fixed_court_turns from public, anon, authenticated;
grant select on public.fixed_court_turns to authenticated;
create index if not exists fixed_court_turns_court_idx on public.fixed_court_turns(court_id);

-- Align the lower bound to the first matching weekday at or after it.
create or replace function public.first_fixed_turn_date(p_anchor date,p_from date)
returns date language sql immutable strict set search_path = pg_catalog as $$
  select p_anchor + ((greatest(p_anchor,p_from) - p_anchor + 6) / 7) * 7
$$;

create or replace function public.fixed_turn_hits(
  turn public.fixed_court_turns, p_start timestamp, p_end timestamp
) returns boolean language sql immutable strict set search_path = public, pg_temp as $$
  select exists (
    select from (select first_fixed_turn_date(turn.starts_on, p_start::date - 1) as first_day) aligned
    cross join lateral generate_series(
      aligned.first_day::timestamp,
      least(turn.ends_on, p_end::date, aligned.first_day + (cardinality(turn.skipped_on) + 2) * 7)::timestamp,
      interval '7 days'
    ) occurrence(day)
    cross join lateral (select occurrence.day::date + turn.start_time as starts_at) slot
    where occurrence.day::date <> all(turn.skipped_on)
      and slot.starts_at < p_end
      and slot.starts_at + make_interval(mins => turn.duration_minutes) > p_start
  )
$$;

-- The row update serializes both kinds of writes under READ COMMITTED and forces
-- a serialization failure for a stale REPEATABLE READ transaction.
create or replace function public.check_calendar_against_fixed_turns()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update courts set name = name where id = new.court_id;
  if exists (select from fixed_court_turns t where t.court_id = new.court_id
    and fixed_turn_hits(t, new.starts_at, new.ends_at)) then
    raise exception 'El horario coincide con un turno fijo' using errcode = '23P01';
  end if;
  return new;
end $$;
drop trigger if exists check_calendar_against_fixed_turns on public.court_calendar_entries;
create trigger check_calendar_against_fixed_turns
before insert or update of court_id,starts_at,ends_at on public.court_calendar_entries
for each row execute function public.check_calendar_against_fixed_turns();
alter table public.court_calendar_entries enable always trigger check_calendar_against_fixed_turns;

create or replace function public.create_fixed_court_turn(
  p_court uuid, p_start date, p_time time, p_name text, p_price numeric, p_end date default null
) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  candidate fixed_court_turns;
  first_start timestamp;
  first_end timestamp;
begin
  update courts c set name = c.name from venues v
    where c.id = p_court and v.id = c.venue_id and v.owner_id = auth.uid() and c.is_active
      and exists (select from profiles p where p.id = v.owner_id and p.role in ('venue_admin','platform_admin'))
    returning c.slot_duration_minutes into candidate.duration_minutes;
  if not found then raise exception 'Cancha no autorizada' using errcode = '42501'; end if;

  if p_start is null or p_start not between date '0001-01-01' and date '9999-12-31'
    or p_time is null or p_time >= time '24:00'
    or p_start + p_time <= clock_timestamp() at time zone 'America/Argentina/Buenos_Aires'
    or (p_end is not null and p_end not between p_start and date '9999-12-31')
    or p_name is null or char_length(btrim(p_name)) not between 1 and 120
    or p_price is null or p_price not between 0 and 99999999.99 or round(p_price, 2) <> p_price then
    raise exception 'Datos de turno fijo inválidos' using errcode = '22023';
  end if;

  first_start := p_start + p_time;
  first_end := first_start + make_interval(mins => candidate.duration_minutes);
  if not exists (select from court_day_slots(p_court, p_start) s
    where s.starts_at = first_start and s.ends_at = first_end) then
    raise exception 'Turno fuera de la grilla de la cancha' using errcode = '23514';
  end if;

  candidate.starts_on := p_start;
  candidate.ends_on := p_end;
  candidate.start_time := p_time;
  candidate.skipped_on := '{}';

  if exists (select from court_calendar_entries e where e.court_id = p_court and e.ends_at > first_start
    and (p_end is null or e.starts_at < p_end + interval '2 days')
    and fixed_turn_hits(candidate, e.starts_at, e.ends_at)) then
    raise exception 'La serie coincide con una reserva o bloqueo' using errcode = '23P01';
  end if;

  -- Relative timing repeats every seven days. Only the first possibly overlapping
  -- week and enough subsequent weeks to outlast existing exceptions need checking.
  if exists (
    select from fixed_court_turns t
    cross join lateral (select first_fixed_turn_date(t.starts_on, p_start - 1) as first_day) aligned
    cross join lateral generate_series(
      aligned.first_day::timestamp,
      least(t.ends_on, aligned.first_day + (cardinality(t.skipped_on) + 2) * 7)::timestamp,
      interval '7 days'
    ) occurrence(day)
    cross join lateral (select occurrence.day::date + t.start_time as starts_at) slot
    where t.court_id = p_court and occurrence.day::date <> all(t.skipped_on)
      and fixed_turn_hits(candidate, slot.starts_at, slot.starts_at + make_interval(mins => t.duration_minutes))
  ) then
    raise exception 'La serie coincide con otro turno fijo' using errcode = '23P01';
  end if;

  insert into fixed_court_turns(court_id, starts_on, ends_on, start_time, duration_minutes, client_name, price)
  values (p_court, p_start, p_end, p_time, candidate.duration_minutes, btrim(p_name), p_price);
end $$;

create or replace function public.change_fixed_court_turn(p_turn uuid, p_skip date default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  turn fixed_court_turns;
  local_now timestamp;
begin
  update courts c set name = c.name from venues v, fixed_court_turns t
    where t.id = p_turn and t.court_id = c.id and v.id = c.venue_id and v.owner_id = auth.uid()
      and exists (select from profiles p where p.id = v.owner_id and p.role in ('venue_admin','platform_admin'));
  if not found then raise exception 'Turno no autorizado' using errcode = '42501'; end if;

  select * into strict turn from fixed_court_turns where id = p_turn;
  if turn.cancelled_at is not null then
    if p_skip is null then return; end if;
    raise exception 'El turno ya fue dado de baja' using errcode = '22023';
  end if;
  local_now := clock_timestamp() at time zone 'America/Argentina/Buenos_Aires';

  if p_skip is null then
    update fixed_court_turns
      set cancelled_at = clock_timestamp(),
          ends_on = least(ends_on, local_now::date - case when local_now::time < start_time then 1 else 0 end)
      where id = p_turn;
  elsif p_skip not between turn.starts_on and coalesce(turn.ends_on, date '9999-12-31')
    or (p_skip - turn.starts_on) % 7 <> 0 or p_skip + turn.start_time <= local_now then
    raise exception 'La fecha no es una ocurrencia futura del turno' using errcode = '22023';
  elsif p_skip <> all(turn.skipped_on) then
    update fixed_court_turns set skipped_on = array_append(skipped_on, p_skip) where id = p_turn;
  end if;
end $$;

create or replace function public.get_schedule_slots(p_venue_id uuid,p_date date,p_days integer default 1)
returns table(court_id uuid,slot_date date,start_time time,end_time time,available boolean,priced boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select c.id,s.starts_at::date,s.starts_at::time,
    case when s.ends_at::time = '00:00' then time '24:00' else s.ends_at::time end,
    not exists (select from court_calendar_entries e where e.court_id = c.id
      and tsrange(e.starts_at,e.ends_at,'[)') && tsrange(s.starts_at,s.ends_at,'[)'))
    and not exists (select from fixed_court_turns t where t.court_id = c.id
      and fixed_turn_hits(t, s.starts_at, s.ends_at)), s.priced
  from venues v join courts c on c.venue_id = v.id cross join generate_series(0,least(p_days,7)-1) i
  cross join lateral court_day_slots(c.id,p_date+i) s
  where v.id = p_venue_id and (v.is_active or v.owner_id = auth.uid()) and (s.priced or v.owner_id = auth.uid())
  order by 2,3,1
$$;

revoke all on function public.first_fixed_turn_date(date,date),
  public.fixed_turn_hits(public.fixed_court_turns,timestamp,timestamp),
  public.check_calendar_against_fixed_turns(),
  public.create_fixed_court_turn(uuid,date,time,text,numeric,date),
  public.change_fixed_court_turn(uuid,date) from public, anon, authenticated;
grant execute on function public.create_fixed_court_turn(uuid,date,time,text,numeric,date),
  public.change_fixed_court_turn(uuid,date) to authenticated;

commit;
