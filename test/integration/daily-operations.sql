-- Run with psql -v ON_ERROR_STOP=1 against seeded Supabase local.
begin;
do $test$
declare
  owner uuid := '00000000-0000-0000-0000-000000000002';
  player uuid := '00000000-0000-0000-0000-000000000001';
  other_owner uuid := '00000000-0000-0000-0000-000000000003';
  venue uuid := gen_random_uuid();
  other_venue uuid := gen_random_uuid();
  court uuid := gen_random_uuid();
  booking uuid := gen_random_uuid();
  manual uuid := gen_random_uuid();
  future_booking uuid := gen_random_uuid();
  fixed uuid := gen_random_uuid();
  request uuid := gen_random_uuid();
  cash_entry uuid;
  client uuid;
  conversation uuid;
  day date := public.cash_today();
  future_day date := day+2;
begin
  insert into public.venues(id,owner_id,name,address,opening_hours)
    values(venue,owner,'Operaciones prueba','La Plata','{}'),
      (other_venue,other_owner,'Operaciones otro dueño','La Plata','{}');
  insert into public.courts(id,venue_id,name,type,surface,slot_duration_minutes)
    values(court,venue,'Cancha prueba','F5','sintetico',60);
  insert into public.pricing_rules(court_id,day_of_week,start_time,end_time,price)
    values(court,extract(dow from future_day),'14:00','18:00',10000);
  insert into public.fixed_court_turns(id,court_id,starts_on,start_time,duration_minutes,client_name,price)
    values(fixed,court,day-1,'13:00',60,'Equipo fijo',6000);
  insert into public.bookings(id,user_id,court_id,booking_date,start_time,end_time,total_price,
    deposit_amount,deposit_method,payment_status,status,source,manual_client_name)
  values
    (booking,player,court,day-1,'10:00','11:00',10000,3000,'transfer','awaiting_verification','pending','platform',null),
    (manual,owner,court,day-1,'12:00','13:00',8000,0,'cash','pending','confirmed','manual','Cliente manual'),
    (future_booking,player,court,future_day,'15:00','16:00',10000,3000,'transfer','pending','confirmed','platform',null);
  insert into public.conversations(venue_id,user_id) values(venue,player) returning id into conversation;
  insert into public.messages(conversation_id,sender_id,content) values(conversation,player,'Mensaje de prueba');

  perform set_config('request.jwt.claim.sub',owner::text,true);
  set local role authenticated;
  update public.bookings set payment_status='paid',status='confirmed' where id=booking;
  if (select balance from public.cash_turns(venue,day-1) t where t.booking_id=booking) is distinct from 7000 then
    raise exception 'The balance must subtract the settled deposit';
  end if;
  perform public.write_venue_cash(venue,'balance',day,'cash',p_booking=>booking,p_request=>request);
  perform public.write_venue_cash(venue,'balance',day,'cash',p_booking=>booking,p_request=>request);
  select id into strict cash_entry from public.venue_cash_entries where booking_id=booking and kind='balance';
  if (select balance from public.cash_turns(venue,day-1) t where t.booking_id=booking) is distinct from 0 then
    raise exception 'The same request must settle the balance once';
  end if;
  perform public.write_venue_cash(venue,'reversal',day,p_reverses=>cash_entry);
  if (select balance from public.cash_turns(venue,day-1) t where t.booking_id=booking) is distinct from 7000 then
    raise exception 'Reversing a collection must reopen the balance';
  end if;
  perform public.write_venue_cash(venue,'debt',day,p_booking=>manual);
  if not exists (select from public.bookings where id=manual and status='completed') then
    raise exception 'A past manual reservation with a recorded debt must complete';
  end if;
  begin
    insert into public.reviews(user_id,venue_id,booking_id,rating) values(owner,venue,manual,5);
    raise exception 'A manual turn must not enable a review';
  exception when insufficient_privilege then null;
  end;
  perform public.write_venue_cash(venue,'balance',day,'card',p_fixed=>fixed,p_occurrence=>day-1);
  perform public.save_venue_client(venue,'Equipo de prueba',p_name=>'Prueba manual',p_phone=>'221 555 5555');
  select id into strict client from public.venue_clients where venue_id=venue and player_id is null;
  perform public.assign_venue_client(client,p_booking=>manual);
  perform public.assign_venue_client(client,p_fixed=>fixed);
  perform public.save_venue_client(venue,'Nota interna',p_player=>player);
  if (select count(*) from public.venue_client_history(venue,p_client=>client)) <> 2
    or not exists(select from public.venue_client_history(venue,p_player=>player)) then
    raise exception 'Client history must include assigned turns and genuine online bookings';
  end if;
  if not exists(select from public.venue_daily_stats(venue,day-1,day) where occupied>0)
    or not exists(select from public.venue_activity_totals(venue,day-1,day) where visits=2) then
    raise exception 'Stats must include occupied turns and visits';
  end if;
  if not exists(select from public.venue_live_events where venue_id=venue and kind='message') then
    raise exception 'A player message must create a venue alert';
  end if;

  perform public.close_venue_cash(venue,day,'{"cash":0,"transfer":3000,"mercadopago":0,"card":6000}');
  if (select (expected->>'card')::numeric from public.venue_cash_closings where venue_id=venue and cash_date=day) is distinct from 6000 then
    raise exception 'Close must snapshot ledger amounts by method';
  end if;
  begin
    perform public.write_venue_cash(venue,'expense',day,'cash',1500,'Gasto posterior');
    raise exception 'A closed day must reject manual entries';
  exception when invalid_parameter_value then null;
  end;
  update public.bookings set payment_status='awaiting_verification' where id=future_booking;
  update public.bookings set payment_status='paid' where id=future_booking;
  if not exists(select from public.venue_cash_entries where booking_id=future_booking
      and kind='deposit' and method='transfer' and amount=3000 and cash_date=day+1)
    or not exists(select from public.venue_live_events where venue_id=venue and kind='transfer') then
    raise exception 'A settlement after close must post to the next open day and the transfer must alert';
  end if;

  perform set_config('request.jwt.claim.sub',other_owner::text,true);
  if exists(select from public.venue_cash_entries where venue_id=venue)
    or exists(select from public.venue_clients where venue_id=venue)
    or exists(select from public.venue_live_events where venue_id=venue)
    or exists(select from public.venue_daily_stats(venue,day-1,day)) then
    raise exception 'Daily data must be isolated even for a platform admin who owns another venue';
  end if;
  begin
    perform public.write_venue_cash(venue,'expense',day,'cash',1,'Otro complejo');
    raise exception 'An owner must not write into another venue ledger';
  exception when insufficient_privilege then null;
  end;

  perform set_config('request.jwt.claim.sub',player::text,true);
  perform public.join_slot_waitlist(court,future_day,'15:00');
  perform public.join_slot_waitlist(court,future_day,'15:00');
  if (select count(*) from public.slot_waitlist where court_id=court) <> 1 then
    raise exception 'A player must have at most one alert for the same turn';
  end if;
  perform set_config('request.jwt.claim.sub',owner::text,true);
  if exists(select from public.slot_waitlist where court_id=court) then
    raise exception 'The venue must not read a player waitlist';
  end if;
  perform public.add_court_block(court,future_day+time '15:00',future_day+time '16:00','lluvia',true);
  set constraints notify_calendar_release immediate;
  perform set_config('request.jwt.claim.sub',player::text,true);
  if exists(select from public.slot_waitlist where court_id=court and notified_at is not null) then
    raise exception 'A booking replaced by a rain block must not alert players';
  end if;
  perform set_config('request.jwt.claim.sub',owner::text,true);
  delete from public.court_calendar_entries where court_id=court and reason='lluvia';
  perform set_config('request.jwt.claim.sub',player::text,true);
  if not exists(select from public.slot_waitlist where court_id=court and notified_at is not null) then
    raise exception 'Removing the block must notify the player';
  end if;
  reset role;
  if (select count(*) from public.notification_outbox
      where event='slot_released' and payload->'slotRelease'->>'courtId'=court::text) <> 1 then
    raise exception 'The alert must enqueue exactly one email';
  end if;
end
$test$;
rollback;
