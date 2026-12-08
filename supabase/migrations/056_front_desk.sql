begin;

create table public.venue_staff (
  venue_id uuid not null references public.venues on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  primary key (venue_id,user_id)
);
alter table public.venue_staff enable row level security;
create policy read_venue_staff on public.venue_staff for select to authenticated
  using (user_id=auth.uid() or public.owns_operation_venue(venue_id));
revoke all on public.venue_staff from public,anon,authenticated;
grant select on public.venue_staff to authenticated;
create index venue_staff_user on public.venue_staff(user_id);

create function public.is_venue_staff(p_venue uuid) returns boolean
language sql stable security definer set search_path=public,pg_temp as $$
  select exists (
    select from venue_staff s join profiles p on p.id=s.user_id
    where s.venue_id=p_venue and s.user_id=auth.uid() and not p.is_banned
  )
$$;

create function public.front_desk_venues()
returns table (id uuid,name text,is_owner boolean)
language sql stable security definer set search_path=public,pg_temp as $$
  select v.id,v.name,owns_operation_venue(v.id) from venues v
  where (v.owner_id=auth.uid() or exists (
    select from venue_staff s where s.user_id=auth.uid() and s.venue_id=v.id
  )) and (owns_operation_venue(v.id) or is_venue_staff(v.id))
  order by v.name,v.id
$$;

create function public.front_desk_team(p_venue uuid)
returns table (user_id uuid,email text)
language sql stable security definer set search_path=public,pg_temp as $$
  select s.user_id,u.email::text from venue_staff s join auth.users u on u.id=s.user_id
  where s.venue_id=p_venue and owns_operation_venue(p_venue)
  order by u.email
$$;

create function public.set_venue_staff(p_venue uuid,p_email text default null,p_remove uuid default null)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare employee uuid;
begin
  if not owns_operation_venue(p_venue) then
    raise exception 'Complejo no autorizado' using errcode='42501';
  end if;
  if p_remove is not null then
    delete from venue_staff where venue_id=p_venue and user_id=p_remove;
    return;
  end if;
  select u.id into employee from auth.users u join profiles p on p.id=u.id
  where lower(u.email)=lower(btrim(p_email)) and u.email_confirmed_at is not null and not p.is_banned
    and u.id<>auth.uid() and u.is_sso_user=false;
  if employee is null then
    raise exception 'Usá el correo de una cuenta activa y verificada distinta de la tuya.' using errcode='22023';
  end if;
  insert into venue_staff values(p_venue,employee) on conflict do nothing;
end $$;

create function public.front_desk_slots(p_venue uuid,p_day date)
returns table(court_id uuid,court_name text,start_time time,end_time time)
language sql stable security definer set search_path=public,pg_temp as $$
  select c.id,c.name,s.starts_at::time,
    case when s.ends_at::time='00:00' then time '24:00' else s.ends_at::time end
  from courts c cross join lateral court_day_slots(c.id,p_day) s
  where c.venue_id=p_venue and (owns_operation_venue(p_venue) or is_venue_staff(p_venue))
    and p_day between cash_today() and cash_today()+90
    and not exists (
      select from court_calendar_entries e where e.court_id=c.id
        and tsrange(e.starts_at,e.ends_at,'[)') && tsrange(s.starts_at,s.ends_at,'[)')
    )
  order by s.starts_at,c.name,c.id
$$;

create function public.front_desk_book(p_venue uuid,p_court uuid,p_day date,p_time time,p_customer text,p_price numeric)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare
  venue_owner uuid;
  slot_end time;
begin
  if not (owns_operation_venue(p_venue) or is_venue_staff(p_venue)) then
    raise exception 'Complejo no autorizado' using errcode='42501';
  end if;
  if p_price is null or p_price not between 0 and 99999999.99 or round(p_price,2)<>p_price
    or coalesce(char_length(btrim(p_customer)),0) not between 1 and 100 then
    raise exception 'Revisá el nombre y el precio del turno.' using errcode='22023';
  end if;
  select s.end_time into slot_end from front_desk_slots(p_venue,p_day) s
  where s.court_id=p_court and s.start_time=p_time;
  if not found then raise exception 'Ese turno ya no está disponible.' using errcode='22023'; end if;
  select owner_id into strict venue_owner from venues where id=p_venue;
  insert into bookings(user_id,court_id,booking_date,start_time,end_time,total_price,deposit_amount,
    deposit_method,payment_status,status,source,manual_client_name)
  values(venue_owner,p_court,p_day,p_time,slot_end,p_price,0,'cash','pending','confirmed','manual',btrim(p_customer));
end $$;

create function public.front_desk_cash_open(p_venue uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
  select (owns_operation_venue(p_venue) or is_venue_staff(p_venue)) and not exists (
    select from venue_cash_closings where venue_id=p_venue and cash_date=cash_today()
  )
$$;

create table public.venue_buffet_products (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  unit_price numeric(10,2) not null check (unit_price between 0.01 and 99999999.99),
  stock int not null default 0 check (stock between 0 and 1000000),
  active boolean not null default true,
  unique (venue_id,id)
);
alter table public.venue_buffet_products enable row level security;
create policy read_buffet_products on public.venue_buffet_products for select to authenticated
  using (public.owns_operation_venue(venue_id) or (active and public.is_venue_staff(venue_id)));
revoke all on public.venue_buffet_products from public,anon,authenticated;
grant select on public.venue_buffet_products to authenticated;
create unique index venue_buffet_product_name on public.venue_buffet_products(venue_id,lower(name));

alter table public.venue_cash_entries drop constraint venue_cash_entries_kind_check;
alter table public.venue_cash_entries add constraint venue_cash_entries_kind_check
  check (kind in ('deposit','refund','balance','expense','reversal','debt','buffet_sale'));

create table public.venue_buffet_sales (
  cash_entry_id uuid primary key references public.venue_cash_entries,
  venue_id uuid not null references public.venues,
  product_id uuid not null,
  quantity int not null check (quantity between 1 and 1000),
  unit_price numeric(10,2) not null,
  foreign key (venue_id,product_id) references public.venue_buffet_products(venue_id,id)
);
alter table public.venue_buffet_sales enable row level security;
create policy read_buffet_sales on public.venue_buffet_sales for select to authenticated
  using (public.owns_operation_venue(venue_id));
revoke all on public.venue_buffet_sales from public,anon,authenticated;
grant select on public.venue_buffet_sales to authenticated;

create function public.save_buffet_product(
  p_venue uuid,p_name text,p_price numeric,p_delta int,p_active boolean,p_product uuid default null,p_expected_stock int default null
) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if not owns_operation_venue(p_venue) then raise exception 'Complejo no autorizado' using errcode='42501'; end if;
  if coalesce(char_length(btrim(p_name)),0) not between 1 and 100 or p_active is null
    or p_price is null or p_price not between 0.01 and 99999999.99 or round(p_price,2)<>p_price
    or p_delta is null or p_delta not between -1000000 and 1000000 then
    raise exception 'Revisá los datos del producto.' using errcode='22023';
  end if;
  if p_product is null then
    if p_delta<0 then raise exception 'El stock inicial no puede ser negativo.' using errcode='22023'; end if;
    insert into venue_buffet_products(venue_id,name,unit_price,stock,active)
      values(p_venue,btrim(p_name),p_price,p_delta,p_active);
  else
    update venue_buffet_products set name=btrim(p_name),unit_price=p_price,stock=stock+p_delta,active=p_active
      where venue_id=p_venue and id=p_product and stock+p_delta between 0 and 1000000
        and (p_delta=0 or stock=p_expected_stock);
    if not found then
      raise exception 'El stock cambió o el ajuste lo deja fuera de rango. Actualizá la página.' using errcode='22023';
    end if;
  end if;
end $$;

create function public.sell_buffet_product(
  p_venue uuid,p_product uuid,p_quantity int,p_method text,p_unit_price numeric,p_day date,p_request uuid
) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare product venue_buffet_products;
begin
  if not (owns_operation_venue(p_venue) or is_venue_staff(p_venue)) then
    raise exception 'Complejo no autorizado' using errcode='42501';
  end if;
  if p_quantity is null or p_quantity not between 1 and 1000 or p_request is null
    or p_method is null or p_method not in ('cash','transfer','mercadopago','card') then
    raise exception 'Revisá la cantidad y el medio de pago.' using errcode='22023';
  end if;
  perform lock_venue_cash(p_venue);
  if exists (select from venue_buffet_sales where cash_entry_id=p_request and venue_id=p_venue) then return; end if;
  if p_day is distinct from cash_today() or exists (
    select from venue_cash_closings where venue_id=p_venue and cash_date=p_day
  ) then raise exception 'La caja del día está cerrada o cambió la fecha.' using errcode='22023'; end if;
  select * into product from venue_buffet_products where venue_id=p_venue and id=p_product and active for update;
  if not found or product.stock<p_quantity then
    raise exception 'El producto no está disponible o quedan menos unidades.' using errcode='22023';
  end if;
  if product.unit_price is distinct from p_unit_price then
    raise exception 'El precio cambió. Actualizá la página antes de cobrar.' using errcode='22023';
  end if;
  if product.unit_price*p_quantity>9999999999.99 then
    raise exception 'El importe supera el máximo de caja.' using errcode='22023';
  end if;
  update venue_buffet_products set stock=stock-p_quantity where id=product.id;
  insert into venue_cash_entries(id,venue_id,cash_date,kind,method,amount,description)
    values(p_request,p_venue,p_day,'buffet_sale',p_method,product.unit_price*p_quantity,
      'Buffet · ' || p_quantity || ' × ' || product.name);
  insert into venue_buffet_sales values(p_request,p_venue,p_product,p_quantity,product.unit_price);
end $$;

create function public.restore_buffet_stock() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if new.kind='reversal' and new.reverses is not null then
    update venue_buffet_products p set stock=p.stock+s.quantity
    from venue_buffet_sales s where s.cash_entry_id=new.reverses and s.venue_id=new.venue_id and p.id=s.product_id;
  end if;
  return new;
end $$;
create trigger restore_buffet_stock after insert on public.venue_cash_entries
  for each row execute function public.restore_buffet_stock();
revoke all on function public.restore_buffet_stock() from public,anon,authenticated;

-- The daily cashier projection excludes the ledger and restricts employees to today.
create or replace function public.cash_turns(p_venue uuid,p_day date)
returns table(booking_id uuid,fixed_turn_id uuid,occurrence_date date,court_id uuid,
  start_time time,client_name text,status text,balance numeric,marked_debt boolean)
language sql stable security definer set search_path=public,pg_temp as $$
  with turns as (
    select b.id as booking_id,null::uuid as fixed_turn_id,b.booking_date as occurrence_date,
      b.court_id,b.start_time,coalesce(b.manual_client_name,bc.full_name,'Reserva') as client_name,b.status,
      greatest(0,b.total_price-case when b.payment_status='paid' and b.source='manual' then b.total_price
        when b.payment_status='paid' then b.deposit_amount else 0 end) as due
    from bookings b join courts c on c.id=b.court_id
    left join venue_booking_contacts bc on bc.booking_id=b.id and bc.venue_id=p_venue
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
  where (owns_operation_venue(p_venue) or (p_day=cash_today() and is_venue_staff(p_venue))) order by t.start_time,t.court_id
$$;

create or replace function public.write_venue_cash(
  p_venue uuid,p_kind text,p_day date,p_method text default null,p_amount numeric default null,
  p_description text default null,p_booking uuid default null,p_fixed uuid default null,
  p_occurrence date default null,p_reverses uuid default null,p_request uuid default null
) returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare
  entry venue_cash_entries;
  turn record;
  booking bookings;
  day date := cash_today();
  owner_access boolean := owns_operation_venue(p_venue);
begin
  if not owner_access and (p_kind is distinct from 'balance' or not is_venue_staff(p_venue)) then
    raise exception 'Complejo no autorizado' using errcode='42501';
  end if;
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
      where id=p_reverses and venue_id=p_venue and kind in ('balance','expense','debt','refund','buffet_sale');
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
    if owner_access and booking.source='manual' and booking.status='confirmed'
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

revoke all on function public.is_venue_staff(uuid),public.front_desk_venues(),public.front_desk_team(uuid),
  public.set_venue_staff(uuid,text,uuid),public.front_desk_slots(uuid,date),public.front_desk_cash_open(uuid),
  public.front_desk_book(uuid,uuid,date,time,text,numeric),public.save_buffet_product(uuid,text,numeric,int,boolean,uuid,int),
  public.sell_buffet_product(uuid,uuid,int,text,numeric,date,uuid) from public,anon;
grant execute on function public.is_venue_staff(uuid),public.front_desk_venues(),public.front_desk_team(uuid),
  public.set_venue_staff(uuid,text,uuid),public.front_desk_slots(uuid,date),public.front_desk_cash_open(uuid),
  public.front_desk_book(uuid,uuid,date,time,text,numeric),public.save_buffet_product(uuid,text,numeric,int,boolean,uuid,int),
  public.sell_buffet_product(uuid,uuid,int,text,numeric,date,uuid) to authenticated;

commit;
