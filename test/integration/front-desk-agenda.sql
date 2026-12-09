-- Run after 058 against seeded Supabase local with psql -v ON_ERROR_STOP=1.
begin;
do $test$
declare
  owner uuid := '00000000-0000-0000-0000-000000000002';
  employee uuid := '00000000-0000-0000-0000-000000000001';
  stranger uuid := '00000000-0000-0000-0000-000000000003';
  venue uuid := gen_random_uuid();
  court uuid := gen_random_uuid();
  day date := public.cash_today();
  booking uuid;
  paid_booking uuid;
  online_booking uuid := gen_random_uuid();
begin
  insert into public.venues(id,owner_id,name,address,opening_hours)
    values (venue,owner,'Agenda Mostrador test','La Plata','{}');
  insert into public.courts(id,venue_id,name,type,surface,slot_duration_minutes)
    values (court,venue,'Court','F5','sintetico',60);
  insert into public.venue_staff values (venue,employee);
  insert into public.court_calendar_entries(court_id,starts_at,ends_at,reason)
    values (court,day+time '10:00',day+time '11:00','mantenimiento');
  insert into public.fixed_court_turns(court_id,starts_on,start_time,duration_minutes,client_name,price)
    values (court,day+1,'12:00',60,'Turno semanal de prueba',10000);
  insert into public.bookings(id,user_id,court_id,booking_date,start_time,end_time,total_price,deposit_amount,source,status,payment_status)
    values (online_booking,employee,court,day+1,'14:00','15:00',10000,3000,'platform','confirmed','pending');

  perform set_config('request.jwt.claim.sub',employee::text,true);
  set local role authenticated;
  if not exists (select from public.front_desk_agenda(venue,day) a where a.kind='blocked' and a.label='mantenimiento')
    or exists (select from public.front_desk_agenda(venue,day) a where a.kind='free' and a.starts_at=day+time '10:00')
    or not exists (select from public.front_desk_agenda(venue,day+1) a where a.kind='fixed' and a.label is null)
    or exists (select from public.front_desk_agenda(venue,day+1) a where a.kind='free' and a.starts_at=day+1+time '12:00')
    or not exists (select from public.front_desk_agenda(venue,day+1) a where a.kind='online' and not a.can_cancel) then
    raise exception 'Agenda availability, occupancy or employee privacy is wrong';
  end if;

  perform public.front_desk_book(venue,court,day,'08:00','Prueba cancelar',10000);
  select a.booking_id into strict booking from public.front_desk_agenda(venue,day) a
    where a.kind='manual' and a.label='Prueba cancelar' and a.can_cancel and a.can_collect;

  perform public.front_desk_book(venue,court,day,'09:00','Prueba cobro',10000);
  select a.booking_id into strict paid_booking from public.front_desk_agenda(venue,day) a where a.label='Prueba cobro';
  perform public.write_venue_cash(venue,'balance',day,'cash',p_booking=>paid_booking);
  if not exists (select from public.front_desk_agenda(venue,day) a
    where a.booking_id=paid_booking and a.balance=0 and not a.can_cancel and not a.can_collect) then
    raise exception 'A paid turn still offers actions for an unpaid turn';
  end if;

  begin
    perform public.front_desk_cancel_manual(venue,paid_booking);
    raise exception 'Paid turn was cancelled';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.front_desk_cancel_manual(venue,online_booking);
    raise exception 'Online turn was cancelled as a manual booking';
  exception when invalid_parameter_value then null;
  end;

  perform set_config('request.jwt.claim.sub',stranger::text,true);
  if exists (select from public.front_desk_agenda(venue,day)) then raise exception 'Outsider can read the agenda'; end if;
  begin
    perform public.front_desk_cancel_manual(venue,booking);
    raise exception 'Outsider can cancel a booking';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claim.sub',employee::text,true);
  if public.front_desk_cancel_manual(venue,booking) is distinct from court
    or public.front_desk_cancel_manual(venue,booking) is not null then
    raise exception 'Manual cancellation or retry failed';
  end if;
  if not exists (select from public.front_desk_agenda(venue,day) a where a.kind='free' and a.starts_at=day+time '08:00') then
    raise exception 'Cancelled slot is still blocked';
  end if;
  perform public.front_desk_book(venue,court,day,'08:00','Prueba reasignar',10000);
end $test$;
rollback;
