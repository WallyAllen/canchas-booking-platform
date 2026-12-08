-- Run against seeded Supabase local with psql -v ON_ERROR_STOP=1.
begin;
do $test$
<<front_desk_test>>
declare
  owner uuid := '00000000-0000-0000-0000-000000000002';
  employee uuid := '00000000-0000-0000-0000-000000000001';
  other_owner uuid := '00000000-0000-0000-0000-000000000003';
  employee_email text;
  venue uuid := gen_random_uuid();
  other_venue uuid := gen_random_uuid();
  court uuid := gen_random_uuid();
  other_court uuid := gen_random_uuid();
  sale uuid := gen_random_uuid();
  product uuid;
  booking uuid;
  event uuid := gen_random_uuid();
  device uuid;
  endpoint text := 'https://fcm.googleapis.com/fcm/send/local-test-' || gen_random_uuid();
  today date := public.cash_today();
begin
  select email into strict employee_email from auth.users where id=employee;
  insert into public.venues(id,owner_id,name,address,opening_hours) values
    (venue,owner,'Front desk test','La Plata','{}'),(other_venue,other_owner,'Other venue','La Plata','{}');
  insert into public.courts(id,venue_id,name,type,surface,slot_duration_minutes) values
    (court,venue,'Court','F5','sintetico',60),(other_court,other_venue,'Other court','F5','sintetico',60);

  perform set_config('request.jwt.claim.sub',owner::text,true);
  set local role authenticated;
  perform public.set_venue_staff(venue,employee_email);
  perform public.save_buffet_product(venue,'Agua',1500.50,4,true);
  select id into strict product from public.venue_buffet_products where venue_id=venue;
  perform public.save_buffet_product(venue,'Agua',1500.50,1,true,product,4);
  begin
    perform public.save_buffet_product(venue,'Agua',1500.50,1,true,product,4);
    raise exception 'An old stock adjustment applied twice';
  exception when invalid_parameter_value then null;
  end;

  perform set_config('request.jwt.claim.sub',employee::text,true);
  if not exists(select from public.front_desk_venues() where id=venue and not is_owner) then
    raise exception 'Employee access was not granted';
  end if;
  if exists(select from public.front_desk_slots(other_venue,today)) or public.front_desk_cash_open(other_venue)
    or exists(select from public.front_desk_team(venue)) then
    raise exception 'Employees must have access only to their venue and duties';
  end if;
  begin
    perform public.front_desk_book(venue,other_court,today,'08:00','Wrong court',20000);
    raise exception 'A court from another venue was booked';
  exception when invalid_parameter_value then null;
  end;
  perform public.front_desk_book(venue,court,today,'08:00','Walk-in',20000);
  begin
    perform public.front_desk_book(venue,court,today,'08:00','Duplicate',20000);
    raise exception 'A duplicated time was booked';
  exception when invalid_parameter_value or exclusion_violation then null;
  end;
  select turn.booking_id into strict booking from public.cash_turns(venue,today) turn where turn.court_id=court;
  perform public.write_venue_cash(venue,'balance',today,'cash',p_booking=>booking);
  if (select balance from public.cash_turns(venue,today) where booking_id=booking) is distinct from 0 then
    raise exception 'Employee collection did not settle the balance';
  end if;
  begin
    perform public.write_venue_cash(venue,'expense',today,'cash',1,'Private expense');
    raise exception 'Employee could register an expense';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.save_buffet_product(venue,'Otro',1,1,true);
    raise exception 'Employee could change the inventory';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.close_venue_cash(venue,today,'{"cash":0}');
    raise exception 'Employee could close the register';
  exception when insufficient_privilege then null;
  end;

  perform public.sell_buffet_product(venue,product,2,'cash',1500.50,today,sale);
  perform public.sell_buffet_product(venue,product,2,'cash',1500.50,today,sale);
  if exists(select from public.venue_cash_entries where venue_id=venue)
    or exists(select from public.cash_activity_totals(venue,today,today)) then
    raise exception 'Employee could read protected cash totals';
  end if;
  begin
    perform public.sell_buffet_product(venue,product,4,'cash',1500.50,today,gen_random_uuid());
    raise exception 'Stock became negative';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.sell_buffet_product(venue,product,1,'cash',1400,today,gen_random_uuid());
    raise exception 'A stale price was accepted';
  exception when invalid_parameter_value then null;
  end;
  perform public.set_front_desk_push(endpoint, repeat('A',87), repeat('A',22));
  if not public.front_desk_push_enabled(endpoint) then raise exception 'Device subscription not saved'; end if;
  reset role;
  select id into strict device from public.venue_push_devices d where d.endpoint=front_desk_test.endpoint;
  insert into public.venue_live_events(id,venue_id,kind) values (event,venue,'booking');
  insert into public.venue_live_events(venue_id,kind) values (venue,'message'),(other_venue,'booking');
  if (select count(*) from public.notification_outbox where payload->'frontDeskPush'->>'device'=device::text)<>1
    or not exists(select from public.front_desk_push_devices(event,device)) then
    raise exception 'Push audience was not limited to the booking at the assigned venue';
  end if;

  perform set_config('request.jwt.claim.sub',owner::text,true);
  set local role authenticated;
  if (select stock from public.venue_buffet_products where id=product) is distinct from 3 or
    (select amount from public.venue_cash_entries where id=sale and kind='buffet_sale') is distinct from 3001.00 then
    raise exception 'The sale did not update stock and cash exactly once';
  end if;
  perform public.write_venue_cash(venue,'reversal',today,p_reverses=>sale);
  perform public.write_venue_cash(venue,'reversal',today,p_reverses=>sale);
  if (select stock from public.venue_buffet_products where id=product) is distinct from 5 then
    raise exception 'Reversal did not restore the original stock exactly once';
  end if;
  perform public.close_venue_cash(venue,today,'{"cash":20000,"transfer":0,"mercadopago":0,"card":0}');
  if public.front_desk_cash_open(venue)
    or (select expected->>'cash' from public.venue_cash_closings where venue_id=venue) ::numeric is distinct from 20000 then
    raise exception 'The close did not reflect the reversed sale';
  end if;
  begin
    perform public.sell_buffet_product(venue,product,1,'cash',1500.50,today,gen_random_uuid());
    raise exception 'The closed cash register accepted a sale';
  exception when invalid_parameter_value then null;
  end;
  perform public.set_venue_staff(venue,p_remove=>employee);
  perform set_config('request.jwt.claim.sub',employee::text,true);
  if exists (select from public.front_desk_venues() where id=venue) then raise exception 'Access survived revocation'; end if;
  reset role;
  if exists(select from public.front_desk_push_devices(event,device)) then
    raise exception 'A queued push ignored subsequent revocation';
  end if;
end $test$;
rollback;
