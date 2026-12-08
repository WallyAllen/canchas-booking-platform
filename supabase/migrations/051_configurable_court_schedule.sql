-- Rollback before accepting new blocks: restore complete_past_bookings from 023,
-- drop the two booking triggers, the schedule functions and court_calendar_entries.
-- A corrected legacy end_time can only be restored from the pre-migration backup.
begin;
create extension if not exists btree_gist;
lock table public.bookings in share row exclusive mode;

create function public.court_booking_range(d date, starts time, ends time)
returns tsrange language sql immutable strict set search_path = pg_catalog as $$
  select tsrange(d + starts, (d + ends) + case when ends < starts then interval '1 day' else interval '0' end, '[)')
$$;

-- The old public checkout used 23:59 as a placeholder. Keep real booked
-- intervals intact when the court's duration is edited later.
alter table public.bookings disable trigger tr_protect_booking_fields;
update public.bookings b set end_time = case
  when b.start_time + make_interval(mins => c.slot_duration_minutes) = time '00:00' then time '24:00'
  else b.start_time + make_interval(mins => c.slot_duration_minutes) end
from public.courts c where c.id = b.court_id and b.source = 'platform' and b.end_time = time '23:59';
alter table public.bookings enable trigger tr_protect_booking_fields;

-- A single exclusion index arbitrates both bookings and closures under concurrency.
create table public.court_calendar_entries (
  id uuid primary key default gen_random_uuid(),
  court_id uuid not null references public.courts on delete cascade,
  booking_id uuid unique references public.bookings on delete cascade,
  starts_at timestamp not null,
  ends_at timestamp not null,
  reason text check (reason in ('lluvia','mantenimiento','torneo','evento')),
  check ((booking_id is null) = (reason is not null)),
  check (ends_at > starts_at),
  exclude using gist (court_id with =, tsrange(starts_at,ends_at,'[)') with &&)
);
alter table public.court_calendar_entries enable row level security;
revoke all on public.court_calendar_entries from public, anon, authenticated;
grant select, delete on public.court_calendar_entries to authenticated;
create policy owner_reads_blocks on public.court_calendar_entries for select to authenticated using
  (booking_id is null and exists (select 1 from public.courts c join public.venues v on v.id=c.venue_id
    where c.id=court_calendar_entries.court_id and v.owner_id=auth.uid()));
create policy owner_removes_blocks on public.court_calendar_entries for delete to authenticated using
  (booking_id is null and exists (select 1 from public.courts c join public.venues v on v.id=c.venue_id
    where c.id=court_calendar_entries.court_id and v.owner_id=auth.uid()));

insert into public.court_calendar_entries(court_id,booking_id,starts_at,ends_at)
select court_id,id,booking_date+start_time,upper(public.court_booking_range(booking_date,start_time,end_time))
from public.bookings where status is distinct from 'cancelled';

-- Returns slots starting on this civil date, including the tail of last night's opening.
create function public.court_day_slots(p_court uuid,p_date date)
returns table(starts_at timestamp, ends_at timestamp, priced boolean)
language sql stable security invoker set search_path = public, pg_temp as $$
  with windows as (
    select d.day, c.slot_duration_minutes as minutes,
      case when v.opening_hours is null or v.opening_hours='{}' then time '00:00'
           else (hours.item->>'open')::time end as opens,
      case when v.opening_hours is null or v.opening_hours='{}' then time '24:00'
           else (hours.item->>'close')::time end as closes
    from courts c join venues v on v.id=c.venue_id
    cross join (values(p_date-1),(p_date)) d(day)
    cross join lateral (select v.opening_hours->(extract(dow from d.day)::int::text) as item) hours
    where c.id=p_court and c.is_active and c.slot_duration_minutes between 1 and 1440
  ), bounds as (
    select day+opens as first_slot, day+closes+
      case when closes<=opens then interval '1 day' else interval '0' end as closing,
      make_interval(mins=>minutes) as duration from windows
  )
  select distinct slot, slot+duration, exists(select 1 from public.pricing_rules r
    where r.court_id=p_court and r.day_of_week=extract(dow from p_date)
    and r.start_time<=slot::time and r.end_time>slot::time)
  from bounds cross join lateral generate_series(first_slot,closing-duration,duration) slot
  where slot::date=p_date
$$;

create function public.get_schedule_slots(p_venue_id uuid,p_date date,p_days integer default 1)
returns table(court_id uuid,slot_date date,start_time time,end_time time,available boolean,priced boolean)
language sql stable security definer set search_path=public,pg_temp as $$
  select c.id,s.starts_at::date,s.starts_at::time,
    case when s.ends_at::time='00:00' then time '24:00' else s.ends_at::time end,
    not exists(select 1 from court_calendar_entries e where e.court_id=c.id
      and tsrange(e.starts_at,e.ends_at,'[)') && tsrange(s.starts_at,s.ends_at,'[)')),s.priced
  from venues v join courts c on c.venue_id=v.id cross join generate_series(0,least(p_days,7)-1) i
  cross join lateral court_day_slots(c.id,p_date+i) s
  where v.id=p_venue_id and (v.is_active or v.owner_id=auth.uid()) and (s.priced or v.owner_id=auth.uid())
  order by 2,3,1
$$;

create function public.check_booking_slot() returns trigger language plpgsql
security definer set search_path=public,pg_temp as $$
begin
  if new.status='cancelled' then return new; end if;
  if tg_op='UPDATE' and (new.court_id,new.booking_date,new.start_time,new.end_time)
    is not distinct from (old.court_id,old.booking_date,old.start_time,old.end_time) then return new; end if;
  if not exists(select 1 from court_day_slots(new.court_id,new.booking_date) s
    where s.starts_at=new.booking_date+new.start_time
      and s.ends_at=upper(court_booking_range(new.booking_date,new.start_time,new.end_time))) then
    raise exception 'Turno fuera de la grilla de la cancha' using errcode='23514';
  end if;
  return new;
end $$;
create trigger check_booking_slot before insert or update of court_id,booking_date,start_time,end_time
on public.bookings for each row execute function public.check_booking_slot();

create function public.sync_booking_interval() returns trigger language plpgsql
security definer set search_path=public,pg_temp as $$
begin
  if tg_op='UPDATE' and (new.status='cancelled')=(old.status='cancelled') and
    (new.court_id,new.booking_date,new.start_time,new.end_time) is not distinct from
    (old.court_id,old.booking_date,old.start_time,old.end_time) then return new; end if;
  delete from court_calendar_entries where booking_id=new.id;
  if new.status is distinct from 'cancelled' then
    insert into court_calendar_entries(court_id,booking_id,starts_at,ends_at)
    values(new.court_id,new.id,new.booking_date+new.start_time,upper(court_booking_range(new.booking_date,new.start_time,new.end_time)));
  end if;
  return new;
end $$;
create trigger sync_booking_interval after insert or update of court_id,booking_date,start_time,end_time,status
on public.bookings for each row execute function public.sync_booking_interval();
alter table public.bookings enable always trigger sync_booking_interval;

create or replace function public.complete_past_bookings() returns void language plpgsql
security definer set search_path=public,pg_temp as $$
begin
  set local session_replication_role=replica;
  update bookings set status='completed' where status='confirmed' and payment_status='paid'
    and upper(court_booking_range(booking_date,start_time,end_time)) < now() at time zone 'America/Argentina/Buenos_Aires';
  set local session_replication_role=default;
end $$;

-- The owner's explicit rain confirmation cancels affected reservations and
-- records the refund owed (paid + venue_rain) in the same transaction as the block.
create function public.add_court_block(p_court uuid,p_start timestamp,p_end timestamp,p_reason text,p_confirm_rain boolean)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare covered boolean;
begin
  select c.is_covered into covered from courts c join venues v on c.venue_id=v.id
    where c.id=p_court and v.owner_id=auth.uid();
  if not found then raise exception 'Cancha no autorizada' using errcode='42501'; end if;
  if p_end<=p_start or p_end<=now() at time zone 'America/Argentina/Buenos_Aires' then
    raise exception 'Rango de bloqueo inválido' using errcode='22023'; end if;
  if p_reason='lluvia' and not covered and p_confirm_rain then
    if exists(select 1 from bookings b where b.court_id=p_court and b.status<>'cancelled'
      and b.booking_date+b.start_time < now() at time zone 'America/Argentina/Buenos_Aires'
      and court_booking_range(b.booking_date,b.start_time,b.end_time) && tsrange(p_start,p_end,'[)')) then
      raise exception 'El rango incluye una reserva que ya comenzó' using errcode='22023';
    end if;
    update bookings b set status='cancelled', cancelled_at=now(), cancelled_reason='venue_rain'
    where b.court_id=p_court and b.status in ('pending','confirmed')
      and court_booking_range(b.booking_date,b.start_time,b.end_time) && tsrange(p_start,p_end,'[)');
  end if;
  insert into court_calendar_entries(court_id,starts_at,ends_at,reason) values(p_court,p_start,p_end,p_reason);
end $$;
revoke all on function public.add_court_block(uuid,timestamp,timestamp,text,boolean) from public,anon;
grant execute on function public.add_court_block(uuid,timestamp,timestamp,text,boolean) to authenticated;

commit;
