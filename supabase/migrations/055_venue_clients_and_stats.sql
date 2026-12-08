begin;

create table public.venue_clients (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues on delete cascade,
  player_id uuid references auth.users on delete cascade,
  name text,
  phone text,
  notes text not null default '' check (char_length(notes)<=2000),
  unique(venue_id,player_id),
  check ((player_id is null and name is not null and char_length(btrim(name)) between 1 and 120
    and coalesce(char_length(phone),0)<=40) or (player_id is not null and name is null and phone is null))
);
create index venue_clients_venue_idx on public.venue_clients(venue_id);

create table public.venue_client_turns (
  client_id uuid not null references public.venue_clients on delete cascade,
  booking_id uuid unique references public.bookings on delete cascade,
  fixed_turn_id uuid unique references public.fixed_court_turns on delete cascade,
  check (num_nonnulls(booking_id,fixed_turn_id)=1)
);

alter table public.venue_clients enable row level security;
alter table public.venue_client_turns enable row level security;
create policy owner_read_clients on public.venue_clients for select to authenticated
  using (public.owns_operation_venue(venue_id));
create policy owner_read_client_turns on public.venue_client_turns for select to authenticated
  using (exists (select from public.venue_clients c where c.id=client_id and public.owns_operation_venue(c.venue_id)));
revoke all on public.venue_clients,public.venue_client_turns from public,anon,authenticated;
grant select on public.venue_clients,public.venue_client_turns to authenticated;

create function public.save_venue_client(p_venue uuid,p_notes text,p_client uuid default null,
  p_name text default null,p_phone text default null,p_player uuid default null) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if not owns_operation_venue(p_venue) then raise exception 'Complejo no autorizado' using errcode='42501'; end if;
  if p_player is not null then
    if not exists (select from venue_booking_contacts c join bookings b on b.id=c.booking_id
      where c.venue_id=p_venue and b.user_id=p_player) then
      raise exception 'Contacto no disponible' using errcode='42501';
    end if;
    insert into venue_clients(venue_id,player_id,notes) values(p_venue,p_player,btrim(p_notes))
    on conflict(venue_id,player_id) do update set notes=excluded.notes;
  elsif p_client is null then
    insert into venue_clients(venue_id,name,phone,notes)
    values(p_venue,btrim(p_name),nullif(btrim(p_phone),''),btrim(p_notes));
  else
    update venue_clients set name=btrim(p_name),phone=nullif(btrim(p_phone),''),notes=btrim(p_notes)
    where id=p_client and venue_id=p_venue and player_id is null;
    if not found then raise exception 'Cliente no autorizado' using errcode='42501'; end if;
  end if;
end $$;

create function public.assign_venue_client(p_client uuid,p_booking uuid default null,p_fixed uuid default null)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if num_nonnulls(p_booking,p_fixed)<>1 then raise exception 'Seleccioná un turno' using errcode='22023'; end if;
  if not exists (
    select from venue_clients c join courts t on t.venue_id=c.venue_id
    where c.id=p_client and c.player_id is null and owns_operation_venue(c.venue_id)
      and (exists (select from bookings b where b.id=p_booking and b.court_id=t.id and b.source='manual')
        or exists (select from fixed_court_turns f where f.id=p_fixed and f.court_id=t.id))
  ) then raise exception 'Cliente o turno no autorizado' using errcode='42501'; end if;
  if p_booking is not null then
    insert into venue_client_turns(client_id,booking_id) values(p_client,p_booking)
    on conflict(booking_id) do update set client_id=excluded.client_id;
  else
    insert into venue_client_turns(client_id,fixed_turn_id) values(p_client,p_fixed)
    on conflict(fixed_turn_id) do update set client_id=excluded.client_id;
  end if;
end $$;

create function public.venue_client_history(p_venue uuid,p_client uuid default null,p_player uuid default null)
returns table(turn_date date,start_time time,court_name text,status text,balance numeric)
language sql stable set search_path=public,pg_temp as $$
  with eligible as (
    select b.id,b.court_id,b.booking_date,b.start_time,b.status,b.source,b.total_price,b.deposit_amount,b.payment_status
    from bookings b join courts c on c.id=b.court_id
    where c.venue_id=p_venue and
      ((p_player is not null and b.source='platform' and b.user_id=p_player and exists (
        select from venue_booking_contacts bc join bookings own on own.id=bc.booking_id
        where bc.venue_id=p_venue and own.user_id=p_player
      )) or (b.source='manual' and exists (
        select from venue_client_turns l join venue_clients vc on vc.id=l.client_id
        where l.booking_id=b.id and vc.id=p_client and vc.venue_id=p_venue
      )))
  ), history as (
    select b.booking_date,b.start_time,c.name,b.status,
      case when b.status in ('confirmed','completed','no_show') and b.booking_date<=cash_today()
      then greatest(0,b.total_price-case when b.payment_status='paid' and b.source='manual' then b.total_price
        when b.payment_status='paid' then b.deposit_amount else 0 end-coalesce(paid.amount,0)) else 0 end balance
    from eligible b join courts c on c.id=b.court_id
    left join lateral (
      select sum(e.amount) as amount from venue_cash_entries e where e.booking_id=b.id and e.kind='balance'
        and not exists (select from venue_cash_entries r where r.reverses=e.id)
    ) paid on true
    union all
    select d::date,t.start_time,c.name,'fixed',greatest(0,t.price-coalesce(paid.amount,0))
    from venue_client_turns l join venue_clients vc on vc.id=l.client_id
    join fixed_court_turns t on t.id=l.fixed_turn_id join courts c on c.id=t.court_id
    cross join lateral generate_series((t.starts_on + ((greatest(t.starts_on,cash_today()-90) - t.starts_on + 6) / 7) * 7)::timestamp,
      least(t.ends_on,cash_today())::timestamp,interval '7 days') d
    left join lateral (
      select sum(e.amount) as amount from venue_cash_entries e
      where e.fixed_turn_id=t.id and e.occurrence_date=d::date and e.kind='balance'
        and not exists (select from venue_cash_entries r where r.reverses=e.id)
    ) paid on true
    where vc.id=p_client and vc.venue_id=p_venue and c.venue_id=p_venue and d::date<>all(t.skipped_on)
  )
  select * from history where owns_operation_venue(p_venue) order by 1 desc,2 desc,3
$$;

-- A security-definer aggregate is required because raw calendar internals are
-- private. Scope every branch to the authorized venue and bound the date range.
create function public.venue_daily_stats(p_venue uuid,p_from date,p_to date)
returns table(court_id uuid,hour_start integer,slots bigint,occupied bigint)
language sql stable security definer set search_path=public,pg_temp as $$
  select c.id,extract(hour from s.starts_at)::int,count(*),count(*) filter (where
    exists (select from court_calendar_entries e join bookings b on b.id=e.booking_id
      where e.court_id=c.id and b.status in ('confirmed','completed')
        and e.starts_at<s.ends_at and e.ends_at>s.starts_at)
    or exists(select from fixed_court_turns t where t.court_id=c.id and fixed_turn_hits(t,s.starts_at,s.ends_at)))
  from courts c cross join lateral generate_series(0,least(p_to-p_from,30)) i
  cross join lateral court_day_slots(c.id,p_from+i) s
  where c.venue_id=p_venue and owns_operation_venue(p_venue) and
    not exists (select from court_calendar_entries e where e.court_id=c.id and e.booking_id is null
      and e.starts_at<s.ends_at and e.ends_at>s.starts_at)
  group by c.id,extract(hour from s.starts_at)
  order by 2,1
$$;

create function public.venue_activity_totals(p_venue uuid,p_from date,p_to date)
returns table(cancelled bigint,client text,visits bigint)
language sql stable set search_path=public,pg_temp as $$
  with scoped as (
    select b.id,b.user_id,b.status,b.source,bc.full_name,vc.id as manual_id,vc.name as manual_name
    from bookings b join courts c on c.id=b.court_id left join venue_booking_contacts bc on bc.booking_id=b.id
    left join venue_client_turns ct on ct.booking_id=b.id left join venue_clients vc on vc.id=ct.client_id
    where c.venue_id=p_venue and b.booking_date between p_from and least(p_to,p_from+30)
      and owns_operation_venue(p_venue)
  ), frequent as (
    select max(full_name) as client,count(*) as visits from scoped
    where source='platform' and full_name is not null and status='completed' group by user_id
    union all
    select max(name),sum(visits)::bigint from (
      select manual_id,max(manual_name) as name,count(*) as visits from scoped
      where manual_id is not null and status='completed' group by manual_id
      union all
      select vc.id,vc.name,count(*) from venue_client_turns l join venue_clients vc on vc.id=l.client_id
      join fixed_court_turns t on t.id=l.fixed_turn_id
      join venue_cash_entries e on e.fixed_turn_id=t.id and e.venue_id=p_venue
      where vc.venue_id=p_venue and owns_operation_venue(p_venue) and e.kind='balance'
        and e.occurrence_date between p_from and least(p_to,p_from+30,cash_today())
        and not exists(select from venue_cash_entries r where r.reverses=e.id)
      group by vc.id,vc.name
    ) manual group by manual_id
    order by visits desc,client limit 10
  )
  select totals.cancelled,f.client,coalesce(f.visits,0)
  from (select count(*) as cancelled from scoped where status='cancelled') totals
  left join frequent f on true
  where owns_operation_venue(p_venue)
$$;

revoke all on function public.save_venue_client(uuid,text,uuid,text,text,uuid),
  public.assign_venue_client(uuid,uuid,uuid),public.venue_client_history(uuid,uuid,uuid),
  public.venue_daily_stats(uuid,date,date), public.venue_activity_totals(uuid,date,date) from public,anon;
grant execute on function public.save_venue_client(uuid,text,uuid,text,text,uuid),
  public.assign_venue_client(uuid,uuid,uuid),public.venue_client_history(uuid,uuid,uuid),
  public.venue_daily_stats(uuid,date,date),public.venue_activity_totals(uuid,date,date) to authenticated;
create function public.venue_player_contacts(p_venue uuid,p_query text default '',p_player uuid default null)
returns table(player_id uuid,full_name text,phone text)
language sql stable set search_path=public,pg_temp as $$
  select distinct on (b.user_id) b.user_id,c.full_name,c.phone
  from venue_booking_contacts c join bookings b on b.id=c.booking_id
  where c.venue_id=p_venue and owns_operation_venue(p_venue)
    and (p_player is null or b.user_id=p_player)
    and (p_query='' or strpos(lower(coalesce(c.full_name,'')),lower(p_query))>0
      or strpos(coalesce(c.phone,''),p_query)>0)
  order by b.user_id,b.booking_date desc,b.id
$$;
revoke all on function public.venue_player_contacts(uuid,text,uuid) from public,anon;
grant execute on function public.venue_player_contacts(uuid,text,uuid) to authenticated;
commit;
