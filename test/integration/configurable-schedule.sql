-- Run against the seeded local database with psql -v ON_ERROR_STOP=1.
-- All fixtures and changes to opening hours roll back.
begin;
do $test$
declare
  venue uuid := '11111111-1111-1111-1111-111111111111';
  player uuid := '00000000-0000-0000-0000-000000000001';
  owner_id uuid := '00000000-0000-0000-0000-000000000002';
  court uuid := gen_random_uuid();
  booking uuid := gen_random_uuid();
  d date := date '2099-01-05';
  dow text := extract(dow from d)::int::text;
begin
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  update public.venues set opening_hours=jsonb_build_object(dow,jsonb_build_object('open','10:00','close','14:30')) where id=venue;
  insert into public.courts(id,venue_id,name,type,surface,slot_duration_minutes) values(court,venue,'Prueba grilla','F5','sintetico',90);
  insert into public.pricing_rules(court_id,day_of_week,start_time,end_time,price) values(court,dow::int,'10:00','14:30',10000);
  if (select count(*) from public.get_schedule_slots(venue,d,7) where court_id=court) <> 3 then
    raise exception 'Debe ofrecer tres turnos de 90 minutos en toda la semana'; end if;
  insert into public.bookings(id,user_id,court_id,booking_date,start_time,end_time,total_price,deposit_amount,payment_status,status)
    values(booking,player,court,d,'10:00','11:30',10000,3000,'paid','confirmed');
  if not exists(select from public.get_schedule_slots(venue,d) where court_id=court and start_time='11:30' and available) then
    raise exception 'Un turno contiguo debe seguir libre'; end if;

  -- Changing the configured duration preserves the interval already sold.
  update public.courts set slot_duration_minutes=60 where id=court;
  begin
    insert into public.bookings(user_id,court_id,booking_date,start_time,end_time,total_price,deposit_amount)
      values(player,court,d,'11:00','12:00',10000,3000);
    raise exception 'El cruce de horarios debió fallar';
  exception when exclusion_violation then null; end;
  begin
    perform public.add_court_block(court,d+time '11:00',d+time '13:00','torneo',false);
    raise exception 'Un torneo no puede desplazar una reserva';
  exception when exclusion_violation then null; end;

  -- Acuerdo B2B: lluvia en cancha descubierta, devolución íntegra a cargo del complejo.
  begin
    perform public.add_court_block(court,d+time '10:00',d+time '12:00','lluvia',false);
    raise exception 'La cancelación por lluvia requiere confirmación';
  exception when exclusion_violation then null; end;
  perform public.add_court_block(court,d+time '10:00',d+time '12:00','lluvia',true);
  if not exists(select from public.bookings where id=booking and status='cancelled' and cancelled_reason='venue_rain'
    and payment_status='paid' and deposit_amount=3000) then raise exception 'Falta la devolución pendiente'; end if;
  if exists(select from public.get_schedule_slots(venue,d) where court_id=court and start_time<'12:00' and available)
    then raise exception 'El bloqueo debe quitar los horarios publicados'; end if;
  delete from public.court_calendar_entries where court_id=court and reason='lluvia';
  if not exists(select from public.get_schedule_slots(venue,d) where court_id=court and start_time='10:00' and available)
    then raise exception 'Levantar el bloqueo debe liberar la cancha'; end if;

  update public.venues set opening_hours=jsonb_build_object(dow,jsonb_build_object('open','23:00','close','02:00')) where id=venue;
  update public.courts set slot_duration_minutes=90 where id=court;
  if not exists(select from public.get_schedule_slots(venue,d+1) where court_id=court and start_time='00:30' and end_time='02:00')
    then raise exception 'Falta el turno que empieza después de medianoche'; end if;
  insert into public.bookings(user_id,court_id,booking_date,start_time,end_time,total_price,deposit_amount)
    values(player,court,d,'23:00','00:30',10000,3000);
  begin
    perform public.add_court_block(court,(d+1)+time '00:00',(d+1)+time '00:15','mantenimiento',false);
    raise exception 'El bloqueo del día siguiente debe ver la reserva de anoche';
  exception when exclusion_violation then null; end;
end $test$;
rollback;
