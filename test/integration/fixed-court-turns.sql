-- Run with psql -v ON_ERROR_STOP=1 against the seeded local database.
begin;
do $test$
declare
  venue uuid := '11111111-1111-1111-1111-111111111111';
  player uuid := '00000000-0000-0000-0000-000000000001';
  owner_id uuid := '00000000-0000-0000-0000-000000000002';
  court uuid := gen_random_uuid();
  turn_id uuid;
  d date := date '2099-01-05';
  dow integer := extract(dow from d);
begin
  update public.venues set is_active = true, opening_hours = jsonb_build_object(
    dow::text, jsonb_build_object('open','23:00','close','02:00')
  ) where id = venue;
  insert into public.courts(id,venue_id,name,type,surface,slot_duration_minutes)
    values(court,venue,'Prueba turno fijo','F5','sintetico',90);
  insert into public.pricing_rules(court_id,day_of_week,start_time,end_time,price)
    values(court,dow,'23:00','24:00',10000);
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  set local role authenticated;
  perform public.create_fixed_court_turn(court,d,'23:00','Equipo de prueba',10000);
  select id into strict turn_id from public.fixed_court_turns where court_id = court;

  begin
    perform public.create_fixed_court_turn(court,d+364,'23:00','Duplicado',10000);
    raise exception 'Una serie sin fin debe impedir otra serie superpuesta incluso un año después';
  exception when exclusion_violation then null; end;
  begin
    perform public.add_court_block(court,d+1+time '00:00',d+1+time '00:15','mantenimiento',false);
    raise exception 'El bloqueo del día siguiente debe ver el turno fijo de anoche';
  exception when exclusion_violation then null; end;

  perform set_config('request.jwt.claim.sub',player::text,true);
  if exists (select from public.fixed_court_turns where id = turn_id) then
    raise exception 'Un jugador no puede leer el nombre ni el precio';
  end if;
  if not exists (select from public.get_schedule_slots(venue,d+364)
    where court_id = court and start_time = '23:00' and not available) then
    raise exception 'El slot público debe aparecer ocupado';
  end if;
  begin
    perform public.change_fixed_court_turn(turn_id,d+7);
    raise exception 'Un jugador no puede modificar una serie ajena';
  exception when insufficient_privilege then null; end;
  reset role;

  begin
    insert into public.bookings(user_id,court_id,booking_date,start_time,end_time,total_price,deposit_amount)
      values(player,court,d,'23:00','00:30',10000,3000);
    raise exception 'Un alta de reserva debe respetar el turno fijo';
  exception when exclusion_violation then null; end;

  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  set local role authenticated;
  perform public.change_fixed_court_turn(turn_id,d+7);
  perform public.change_fixed_court_turn(turn_id,d+7);
  perform public.create_fixed_court_turn(court,d+7,'23:00','Reemplazo por una fecha',10000,d+7);
  perform public.change_fixed_court_turn(turn_id,d+14);
  if not exists (select from public.get_schedule_slots(venue,d+14)
    where court_id = court and start_time = '23:00' and available) then
    raise exception 'Saltear una fecha debe liberar ese horario';
  end if;
  if not exists (select from public.get_schedule_slots(venue,d+21)
    where court_id = court and start_time = '23:00' and not available) then
    raise exception 'La semana siguiente debe seguir ocupada';
  end if;

  perform public.change_fixed_court_turn(turn_id);
  if not exists (select from public.get_schedule_slots(venue,d)
    where court_id = court and start_time = '23:00' and available) then
    raise exception 'La baja debe liberar las fechas futuras';
  end if;
  if not exists (select from public.get_schedule_slots(venue,d+7)
    where court_id = court and start_time = '23:00' and not available) then
    raise exception 'La baja no debe liberar las fechas de otra serie';
  end if;
  perform public.add_court_block(court,d+35+time '23:00',d+36+time '00:30','torneo',false);
  begin
    perform public.create_fixed_court_turn(court,d+28,'23:00','Bloqueado',10000);
    raise exception 'Crear una serie debe comprobar los bloqueos de semanas posteriores';
  exception when exclusion_violation then null; end;
  reset role;
end $test$;
rollback;
