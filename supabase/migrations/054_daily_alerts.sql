begin;
create table public.venue_live_events (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues on delete cascade,
  kind text not null check(kind in ('booking','transfer','message')),
  created_at timestamptz not null default now()
);
create index venue_live_events_recent on public.venue_live_events(venue_id,created_at desc);
alter table public.venue_live_events enable row level security;
create policy venue_live_read on public.venue_live_events for select to authenticated
  using (public.owns_operation_venue(venue_id));
revoke all on public.venue_live_events from public,anon,authenticated;
grant select on public.venue_live_events to authenticated;
alter publication supabase_realtime add table public.venue_live_events;
select cron.schedule('purge-venue-live-events','23 3 * * *',
  $$delete from public.venue_live_events where created_at<now()-interval '14 days'$$);

create function public.emit_venue_live_event() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  venue uuid;
  event_kind text;
begin
  if tg_table_name='messages' then
    select venue_id into venue from conversations where id=new.conversation_id and user_id=new.sender_id;
    event_kind := 'message';
  elsif new.source='platform' then
    if new.payment_status='awaiting_verification' then
      if tg_op='INSERT' or old.payment_status is distinct from new.payment_status then event_kind := 'transfer'; end if;
    elsif new.status='confirmed' then
      if tg_op='INSERT' or old.status is distinct from new.status then event_kind := 'booking'; end if;
    end if;
    select venue_id into venue from courts where id=new.court_id;
  end if;
  if venue is not null and event_kind is not null then
    insert into venue_live_events(venue_id,kind) values(venue,event_kind);
  end if;
  return new;
end $$;
revoke all on function public.emit_venue_live_event() from public,anon,authenticated;
create trigger emit_booking_live_event after insert or update of status,payment_status on public.bookings
  for each row execute function public.emit_venue_live_event();
create trigger emit_message_live_event after insert on public.messages
  for each row execute function public.emit_venue_live_event();

create table public.slot_waitlist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  court_id uuid not null references public.courts on delete cascade,
  slot_date date not null,
  start_time time not null,
  notified_at timestamptz,
  unique(user_id,court_id,slot_date,start_time)
);
create index slot_waitlist_slots on public.slot_waitlist(court_id,slot_date,start_time)
  where notified_at is null;
alter table public.slot_waitlist enable row level security;
create policy read_own_waitlist on public.slot_waitlist for select to authenticated using (user_id=auth.uid());
create policy delete_own_waitlist on public.slot_waitlist for delete to authenticated using (user_id=auth.uid());
revoke all on public.slot_waitlist from public,anon,authenticated;
grant select,delete on public.slot_waitlist to authenticated;
alter publication supabase_realtime add table public.slot_waitlist;
select cron.schedule('purge-slot-waitlist','33 3 * * *',
  $$delete from public.slot_waitlist where slot_date < public.cash_today()-7$$);

create function public.join_slot_waitlist(p_court uuid,p_day date,p_time time) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare venue uuid;
begin
  if auth.uid() is null then raise exception 'Iniciá sesión para pedir un aviso' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('waitlist-user:' || auth.uid(),0));
  perform pg_advisory_xact_lock(hashtextextended('waitlist-court:' || p_court,0));
  select v.id into venue from courts c join venues v on v.id=c.venue_id
    where c.id=p_court and c.is_active and v.is_active;
  if venue is null or p_day is null or p_time is null or p_day>cash_today()+90
    or p_day+p_time<=now() at time zone 'America/Argentina/Buenos_Aires'
    or not exists (
      select from get_schedule_slots(venue,p_day) s
      where s.court_id=p_court and s.slot_date=p_day and s.start_time=p_time and s.priced and not s.available
    ) then raise exception 'Ese turno ya está libre o no admite avisos' using errcode='22023'; end if;
  if exists(select from slot_waitlist where user_id=auth.uid() and court_id=p_court
    and slot_date=p_day and start_time=p_time and notified_at is null) then return; end if;
  if (select count(*) from slot_waitlist where user_id=auth.uid() and slot_date>=cash_today()
    and notified_at is null) >= 20 then
    raise exception 'Ya tenés 20 avisos activos' using errcode='22023';
  end if;
  insert into slot_waitlist(user_id,court_id,slot_date,start_time) values(auth.uid(),p_court,p_day,p_time)
  on conflict(user_id,court_id,slot_date,start_time) do update set notified_at=null;
end $$;
revoke all on function public.join_slot_waitlist(uuid,date,time) from public,anon;
grant execute on function public.join_slot_waitlist(uuid,date,time) to authenticated;

alter table public.notification_outbox drop constraint notification_outbox_event_check;
alter table public.notification_outbox add constraint notification_outbox_event_check
  check(event in ('booking_confirmed','booking_reminder','booking_cancelled','welcome','announcement','slot_released'));

-- Deferred until all calendar changes in the transaction are visible, including
-- a replacement booking or rain block. Notify only if the public slot is free.
create function public.notify_released_slots() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  venue uuid;
  venue_name text;
  court_name text;
  from_day date;
  until_day date;
begin
  if tg_table_name='court_calendar_entries' then
    from_day := old.starts_at::date-1;
    until_day := old.ends_at::date;
  else
    if tg_op='UPDATE' and (new.cancelled_at,new.ends_on,new.skipped_on)
       is not distinct from (old.cancelled_at,old.ends_on,old.skipped_on) then return null; end if;
    from_day := greatest(old.starts_on,cash_today());
    until_day := least(old.ends_on,cash_today()+90);
  end if;
  if until_day<cash_today() then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended('waitlist-court:' || old.court_id,0));
  select v.id,v.name,c.name into venue,venue_name,court_name from courts c join venues v on v.id=c.venue_id
    where c.id=old.court_id and c.is_active and v.is_active;
  if venue is null then return null; end if;
  with released as (
    update slot_waitlist w set notified_at=now() where w.court_id=old.court_id and w.notified_at is null
      and w.slot_date between from_day and until_day
      and w.slot_date+w.start_time>now() at time zone 'America/Argentina/Buenos_Aires'
      and exists (
        select from get_schedule_slots(venue,w.slot_date) s where s.court_id=w.court_id
          and s.slot_date=w.slot_date and s.start_time=w.start_time and s.available and s.priced
      )
    returning w.user_id,w.court_id,w.slot_date,w.start_time
  )
  insert into notification_outbox(event,payload)
    select 'slot_released',jsonb_build_object('slotRelease',jsonb_build_object(
      'email',u.email,'venue',venue_name,'court',court_name,'courtId',r.court_id,
      'date',r.slot_date,'time',r.start_time))
    from released r join auth.users u on u.id=r.user_id
    where u.email is not null and u.email_confirmed_at is not null;
  return null;
end $$;
revoke all on function public.notify_released_slots() from public,anon,authenticated;
create constraint trigger notify_calendar_release after delete on public.court_calendar_entries
  deferrable initially deferred for each row execute function public.notify_released_slots();
alter table public.court_calendar_entries enable always trigger notify_calendar_release;
create constraint trigger notify_fixed_release after update or delete on public.fixed_court_turns
  deferrable initially deferred for each row execute function public.notify_released_slots();
commit;
