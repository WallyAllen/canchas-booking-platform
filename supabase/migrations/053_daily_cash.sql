-- Cash entries are a venue ledger. They never initiate a payment or a refund.
begin;

create table public.venue_cash_entries (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues,
  cash_date date not null,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  kind text not null check (kind in ('deposit','refund','balance','expense','reversal','debt')),
  method text check (method in ('cash','transfer','mercadopago','card')),
  amount numeric(12,2) not null,
  description text not null,
  booking_id uuid,
  fixed_turn_id uuid,
  occurrence_date date,
  reverses uuid unique references public.venue_cash_entries
);
create index venue_cash_entries_day on public.venue_cash_entries(venue_id,cash_date);
create index venue_cash_entries_booking on public.venue_cash_entries(booking_id) where booking_id is not null;
create index venue_cash_entries_fixed on public.venue_cash_entries(fixed_turn_id,occurrence_date) where fixed_turn_id is not null;
create unique index venue_cash_single_deposit on public.venue_cash_entries(booking_id) where kind='deposit';

create table public.venue_cash_closings (
  venue_id uuid not null references public.venues,
  cash_date date not null,
  closed_at timestamptz not null default now(),
  closed_by uuid not null default auth.uid(),
  expected jsonb not null,
  counted jsonb not null,
  primary key(venue_id,cash_date)
);

create function public.owns_operation_venue(p_venue uuid) returns boolean
language sql stable set search_path=public,pg_temp as $$
  select exists (
    select from venues v join profiles p on p.id=v.owner_id
    where v.id=p_venue and v.owner_id=auth.uid() and p.role in ('venue_admin','platform_admin')
  )
$$;
revoke all on function public.owns_operation_venue(uuid) from public, anon;
grant execute on function public.owns_operation_venue(uuid) to authenticated;

alter table public.venue_cash_entries enable row level security;
alter table public.venue_cash_closings enable row level security;
create policy owner_cash_entries on public.venue_cash_entries for select to authenticated
  using (public.owns_operation_venue(venue_id));
create policy owner_cash_closings on public.venue_cash_closings for select to authenticated
  using (public.owns_operation_venue(venue_id));
revoke all on public.venue_cash_entries,public.venue_cash_closings from public,anon,authenticated;
grant select on public.venue_cash_entries,public.venue_cash_closings to authenticated;

create function public.cash_today() returns date language sql stable set search_path=pg_catalog as $$
  select (now() at time zone 'America/Argentina/Buenos_Aires')::date
$$;

create function public.lock_venue_cash(p_venue uuid) returns void language sql set search_path=pg_catalog as $$
  select pg_advisory_xact_lock(hashtextextended('venue_cash:' || p_venue,0))
$$;
revoke all on function public.lock_venue_cash(uuid) from public,anon,authenticated;

-- An online settlement arriving after a close is posted to the next open day.
create function public.record_deposit_cash() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  venue uuid;
  day date := cash_today();
begin
  if new.source is distinct from 'platform' or coalesce(new.deposit_amount,0) <= 0
    or new.payment_status is not distinct from old.payment_status then return new; end if;
  if not coalesce(new.payment_status='paid' and
      ((new.deposit_method='mercadopago' and nullif(new.mp_payment_id,'') is not null) or
       (new.deposit_method='transfer' and old.payment_status='awaiting_verification')),false) then
    return new;
  end if;
  select venue_id into strict venue from courts where id=new.court_id;
  perform lock_venue_cash(venue);
  while exists (select from venue_cash_closings where venue_id=venue and cash_date=day) loop
    day := day + 1;
  end loop;
  insert into venue_cash_entries(venue_id,cash_date,kind,method,amount,description,booking_id)
  values(venue,day,'deposit',new.deposit_method,new.deposit_amount,'Seña registrada',new.id)
  on conflict (booking_id) where kind='deposit' do nothing;
  return new;
end $$;
create trigger record_deposit_cash after update of payment_status on public.bookings
  for each row execute function public.record_deposit_cash();
revoke all on function public.record_deposit_cash() from public,anon,authenticated;

-- Existing paid deposits have no settlement timestamp. Preserve the date of the
-- transfer report or reservation as the historical estimate, explicitly labeled.
insert into public.venue_cash_entries(venue_id,cash_date,kind,method,amount,description,booking_id,created_by)
select c.venue_id,(coalesce(b.transfer_reported_at,b.created_at) at time zone 'America/Argentina/Buenos_Aires')::date,
  'deposit',b.deposit_method,b.deposit_amount,'Seña anterior a caja · fecha estimada',b.id,null
from public.bookings b join public.courts c on c.id=b.court_id
where b.source='platform' and b.payment_status='paid' and b.deposit_amount>0 and
  ((b.deposit_method='mercadopago' and nullif(b.mp_payment_id,'') is not null) or
   (b.deposit_method='transfer' and b.transfer_reported_at is not null));

-- The owner can complete an offline turn, but only a genuine player booking
-- can confer eligibility to review that venue.
drop policy "Users can insert review if they have completed booking" on public.reviews;
create policy "Users can insert review if they have completed booking" on public.reviews
for insert to authenticated with check (
  user_id=auth.uid() and exists (
    select from public.bookings b join public.courts c on c.id=b.court_id
    join public.venues v on v.id=c.venue_id
    where b.id=booking_id and b.user_id=auth.uid() and b.status='completed'
      and b.source='platform' and c.venue_id=reviews.venue_id and v.owner_id<>auth.uid()
  )
);

create function public.cash_turns(p_venue uuid,p_day date)
returns table(booking_id uuid,fixed_turn_id uuid,occurrence_date date,court_id uuid,
  start_time time,client_name text,status text,balance numeric,marked_debt boolean)
language sql stable set search_path=public,pg_temp as $$
  with turns as (
    select b.id as booking_id,null::uuid as fixed_turn_id,b.booking_date as occurrence_date,
      b.court_id,b.start_time,coalesce(b.manual_client_name,bc.full_name,'Reserva') as client_name,b.status,
      greatest(0,b.total_price-case when b.payment_status='paid' and b.source='manual' then b.total_price
        when b.payment_status='paid' then b.deposit_amount else 0 end) as due
    from bookings b join courts c on c.id=b.court_id
    left join venue_booking_contacts bc on bc.booking_id=b.id
    where c.venue_id=p_venue and b.booking_date=p_day and b.status in ('confirmed','completed','no_show')
    union all
    select null,t.id,p_day,t.court_id,t.start_time,t.client_name,'fixed',t.price
    from fixed_court_turns t join courts c on c.id=t.court_id
    where c.venue_id=p_venue and p_day>=t.starts_on and (t.ends_on is null or p_day<=t.ends_on)
      and (p_day-t.starts_on)%7=0 and p_day<>all(t.skipped_on)
  )
  select t.booking_id,t.fixed_turn_id,t.occurrence_date,t.court_id,t.start_time,t.client_name,t.status,
    greatest(0,t.due-coalesce(e.balance,0)),coalesce(e.debt,false)
  from turns t
  left join lateral (
    select sum(x.amount) filter (where x.kind='balance') as balance,bool_or(x.kind='debt') as debt
    from venue_cash_entries x where x.venue_id=p_venue and x.kind in ('balance','debt')
      and (x.booking_id=t.booking_id or (x.fixed_turn_id=t.fixed_turn_id and x.occurrence_date=t.occurrence_date))
      and not exists (select from venue_cash_entries r where r.reverses=x.id)
  ) e on true
  where owns_operation_venue(p_venue) order by t.start_time,t.court_id
$$;

create function public.write_venue_cash(
  p_venue uuid,p_kind text,p_day date,p_method text default null,p_amount numeric default null,
  p_description text default null,p_booking uuid default null,p_fixed uuid default null,
  p_occurrence date default null,p_reverses uuid default null,p_request uuid default null
) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare
  entry venue_cash_entries;
  turn record;
  booking bookings;
  day date := cash_today();
begin
  if not owns_operation_venue(p_venue) then raise exception 'Complejo no autorizado' using errcode='42501'; end if;
  -- Always lock a booking before the cash lock, matching the settlement trigger.
  if p_booking is not null then
    select b.* into booking from bookings b join courts c on c.id=b.court_id
      where b.id=p_booking and c.venue_id=p_venue for update of b;
    if not found then raise exception 'Reserva no autorizada' using errcode='42501'; end if;
  elsif p_fixed is not null then
    perform from fixed_court_turns t join courts c on c.id=t.court_id
      where t.id=p_fixed and c.venue_id=p_venue for update of t;
    if not found then raise exception 'Turno fijo no autorizado' using errcode='42501'; end if;
  end if;
  perform lock_venue_cash(p_venue);
  if exists (select from venue_cash_entries where id=p_request and venue_id=p_venue) then return; end if;
  if p_day is distinct from day or exists (select from venue_cash_closings where venue_id=p_venue and cash_date=day) then
    raise exception 'La caja del día está cerrada o cambió la fecha' using errcode='22023';
  end if;
  if p_kind='reversal' then
    select * into entry from venue_cash_entries
      where id=p_reverses and venue_id=p_venue and kind in ('balance','expense','debt','refund');
    if not found then raise exception 'Movimiento no anulable' using errcode='22023'; end if;
    insert into venue_cash_entries(id,venue_id,cash_date,kind,method,amount,description,booking_id,fixed_turn_id,occurrence_date,reverses)
    values(coalesce(p_request,gen_random_uuid()),p_venue,day,'reversal',entry.method,-entry.amount,
      'Anulación · ' || entry.description,entry.booking_id,entry.fixed_turn_id,entry.occurrence_date,entry.id)
    on conflict (reverses) do nothing;
    return;
  elsif p_kind='refund' then
    select * into entry from venue_cash_entries where booking_id=p_booking and venue_id=p_venue and kind='deposit';
    if not found or booking.status is distinct from 'cancelled'
      or not coalesce(booking.payment_status='refunded' or booking.cancelled_reason='venue_rain',false) then
      raise exception 'La reserva no tiene una devolución para registrar' using errcode='22023';
    end if;
    if exists (select from venue_cash_entries r where r.booking_id=p_booking and r.kind='refund'
      and not exists (select from venue_cash_entries undo where undo.reverses=r.id)) then return; end if;
    insert into venue_cash_entries(id,venue_id,cash_date,kind,method,amount,description,booking_id)
    values(coalesce(p_request,gen_random_uuid()),p_venue,day,'refund',entry.method,-entry.amount,
      'Devolución verificada',p_booking);
    return;
  elsif p_kind='expense' then
    if p_amount is null or p_amount not between 0.01 and 99999999.99
      or round(p_amount,2)<>p_amount or coalesce(char_length(btrim(p_description)),0) not between 1 and 160 then
      raise exception 'Ingresá un importe y un concepto válidos' using errcode='22023';
    end if;
    p_amount := -p_amount;
  elsif p_kind in ('balance','debt') then
    if num_nonnulls(p_booking,p_fixed)<>1 then raise exception 'Seleccioná un turno' using errcode='22023'; end if;
    select * into turn from cash_turns(p_venue,coalesce(booking.booking_date,p_occurrence))
      where booking_id=p_booking or fixed_turn_id=p_fixed;
    if not found or turn.occurrence_date>day or turn.balance<=0 or (p_kind='debt' and turn.marked_debt) then
      raise exception 'El turno no tiene saldo registrable' using errcode='22023';
    end if;
    p_amount := case when p_kind='balance' then turn.balance else 0 end;
    p_description := case when p_kind='balance' then 'Cobro · ' else 'Deuda · ' end || turn.client_name;
    p_occurrence := turn.occurrence_date;
    if p_kind='debt' then p_method := null; end if;
    if booking.source='manual' and booking.status='confirmed'
      and upper(court_booking_range(booking.booking_date,booking.start_time,booking.end_time))
          <= now() at time zone 'America/Argentina/Buenos_Aires' then
      update bookings set status='completed' where id=booking.id;
    end if;
  else
    raise exception 'Movimiento inválido' using errcode='22023';
  end if;
  if p_kind<>'debt' and (p_method is null or p_method not in ('cash','transfer','mercadopago','card')) then
    raise exception 'Seleccioná un medio de pago' using errcode='22023';
  end if;
  insert into venue_cash_entries(id,venue_id,cash_date,kind,method,amount,description,booking_id,fixed_turn_id,occurrence_date)
  values(coalesce(p_request,gen_random_uuid()),p_venue,day,p_kind,p_method,p_amount,btrim(p_description),p_booking,p_fixed,p_occurrence);
end $$;

create function public.close_venue_cash(p_venue uuid,p_day date,p_counted jsonb) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare
  totals jsonb := '{}';
  medium text;
  value numeric;
begin
  if not owns_operation_venue(p_venue) then raise exception 'Complejo no autorizado' using errcode='42501'; end if;
  perform lock_venue_cash(p_venue);
  if p_day is null or p_day>cash_today() then raise exception 'Fecha de cierre inválida' using errcode='22023'; end if;
  if exists (
    select from bookings b join courts c on c.id=b.court_id
    where c.venue_id=p_venue and b.source='platform' and b.payment_status='paid'
      and (b.deposit_method='mercadopago' or b.deposit_method is null)
      and nullif(b.mp_payment_id,'') is null and
      (b.created_at at time zone 'America/Argentina/Buenos_Aires')::date=p_day
  ) then raise exception 'Hay reservas pagadas sin comprobante de Mercado Pago. Revisalas antes del cierre.' using errcode='22023';
  end if;
  foreach medium in array array['cash','transfer','mercadopago','card'] loop
    if jsonb_typeof(p_counted->medium) is distinct from 'number' then
      raise exception 'Completá todos los importes' using errcode='22023';
    end if;
    value := (p_counted->>medium)::numeric;
    if value not between -9999999999.99 and 9999999999.99 or round(value,2)<>value then
      raise exception 'Importe de cierre inválido' using errcode='22023';
    end if;
    select coalesce(sum(amount),0) into value from venue_cash_entries
      where venue_id=p_venue and cash_date=p_day and method=medium;
    totals := totals || jsonb_build_object(medium,value);
  end loop;
  insert into venue_cash_closings(venue_id,cash_date,expected,counted)
  values(p_venue,p_day,totals,p_counted) on conflict do nothing;
end $$;

create function public.cash_pending_refunds(p_venue uuid)
returns table(booking_id uuid,booking_date date,start_time time,deposit numeric)
language sql stable set search_path=public,pg_temp as $$
  select b.id,b.booking_date,b.start_time,e.amount from venue_cash_entries e
  join bookings b on b.id=e.booking_id join courts c on c.id=b.court_id
  where e.venue_id=p_venue and c.venue_id=p_venue and owns_operation_venue(p_venue)
    and e.kind='deposit' and b.status='cancelled'
    and (b.payment_status='refunded' or b.cancelled_reason='venue_rain')
    and not exists (select from venue_cash_entries r where r.booking_id=b.id and r.kind='refund'
      and not exists (select from venue_cash_entries undo where undo.reverses=r.id))
  order by b.booking_date desc,b.start_time desc
$$;

create or replace function public.complete_past_bookings() returns void
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  set local session_replication_role=replica;
  update bookings b set status='completed' where b.status='confirmed'
    and (b.payment_status='paid' or (b.source='manual' and exists (
      select from venue_cash_entries e where e.booking_id=b.id and e.kind in ('balance','debt')
        and not exists (select from venue_cash_entries r where r.reverses=e.id)
    )))
    and upper(court_booking_range(b.booking_date,b.start_time,b.end_time))
      < now() at time zone 'America/Argentina/Buenos_Aires';
  set local session_replication_role=default;
end $$;
revoke all on function public.complete_past_bookings() from public,anon,authenticated;

create function public.cash_activity_totals(p_venue uuid,p_from date,p_to date)
returns table(kind text,method text,amount numeric)
language sql stable set search_path=public,pg_temp as $$
  select case when e.kind='reversal' then original.kind || '_reversal' else e.kind end,e.method,sum(e.amount)
  from venue_cash_entries e left join venue_cash_entries original on original.id=e.reverses
  where e.venue_id=p_venue and e.method is not null and owns_operation_venue(p_venue)
    and e.cash_date between p_from and least(p_to,p_from+30)
  group by 1,2
$$;

revoke all on function public.cash_turns(uuid,date),
  public.write_venue_cash(uuid,text,date,text,numeric,text,uuid,uuid,date,uuid,uuid),
  public.close_venue_cash(uuid,date,jsonb),public.cash_pending_refunds(uuid),
  public.cash_activity_totals(uuid,date,date) from public,anon;
grant execute on function public.cash_turns(uuid,date),
  public.write_venue_cash(uuid,text,date,text,numeric,text,uuid,uuid,date,uuid,uuid),
  public.close_venue_cash(uuid,date,jsonb),public.cash_pending_refunds(uuid),
  public.cash_activity_totals(uuid,date,date) to authenticated;
commit;
