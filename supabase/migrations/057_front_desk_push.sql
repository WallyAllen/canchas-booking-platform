begin;

create table public.venue_push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth_key text not null,
  created_at timestamptz not null default now()
);
alter table public.venue_push_devices enable row level security;
create policy own_push_devices on public.venue_push_devices for select to authenticated using (user_id=auth.uid());
revoke all on public.venue_push_devices from public,anon,authenticated;
create index venue_push_devices_user on public.venue_push_devices(user_id);

create function public.set_front_desk_push(p_endpoint text,p_p256dh text default null,p_auth text default null)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sesión no autorizada' using errcode='42501'; end if;
  if p_p256dh is null and p_auth is null then
    delete from venue_push_devices where user_id=auth.uid() and endpoint=p_endpoint;
    return;
  end if;
  if not exists (select from front_desk_venues()) then
    raise exception 'Mostrador no autorizado' using errcode='42501';
  end if;
  if coalesce(length(p_endpoint),0) not between 1 and 2048 or p_p256dh is null or p_auth is null
    or p_p256dh !~ '^[A-Za-z0-9_-]{87}$' or p_auth !~ '^[A-Za-z0-9_-]{22}$' then
    raise exception 'Suscripción inválida' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('venue_push:' || auth.uid(),0));
  insert into venue_push_devices(user_id,endpoint,p256dh,auth_key)
    values(auth.uid(),p_endpoint,p_p256dh,p_auth)
    on conflict (endpoint) do update set p256dh=excluded.p256dh,auth_key=excluded.auth_key,created_at=now()
      where venue_push_devices.user_id=excluded.user_id;
  if not found then raise exception 'Desactivá y volvé a activar los avisos de este dispositivo' using errcode='22023'; end if;
  delete from venue_push_devices where id in (
    select id from venue_push_devices where user_id=auth.uid() order by created_at desc,id offset 5
  );
end $$;

create function public.front_desk_push_enabled(p_endpoint text)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
  select exists(select from venue_push_devices where user_id=auth.uid() and endpoint=p_endpoint)
$$;

create function public.front_desk_push_devices(p_event uuid,p_device uuid)
returns table(id uuid,endpoint text,p256dh text,auth_key text,kind text)
language sql stable security definer set search_path=public,pg_temp as $$
  select d.id,d.endpoint,d.p256dh,d.auth_key,e.kind from venue_live_events e
  join venues v on v.id=e.venue_id
  join venue_push_devices d on (d.user_id=v.owner_id or (e.kind='booking' and exists (
    select from venue_staff s where s.venue_id=v.id and s.user_id=d.user_id
  )))
  join profiles p on p.id=d.user_id and not p.is_banned
  where e.id=p_event and d.id=p_device and e.created_at >= now()-interval '1 hour'
$$;

revoke all on function public.set_front_desk_push(text,text,text),public.front_desk_push_enabled(text)
  from public,anon;
grant execute on function public.set_front_desk_push(text,text,text),public.front_desk_push_enabled(text) to authenticated;
revoke all on function public.front_desk_push_devices(uuid,uuid) from public,anon,authenticated;
grant execute on function public.front_desk_push_devices(uuid,uuid) to service_role;

alter table public.notification_outbox drop constraint notification_outbox_event_check;
alter table public.notification_outbox add constraint notification_outbox_event_check check (event in (
  'booking_confirmed','booking_reminder','booking_cancelled','welcome','announcement','slot_released','front_desk_push'
));

create function public.queue_front_desk_push() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  insert into notification_outbox(event,payload)
  select 'front_desk_push',jsonb_build_object('frontDeskPush',jsonb_build_object('event',new.id,'device',d.id))
  from (
    select owner_id as user_id from venues where id=new.venue_id
    union
    select s.user_id from venue_staff s where s.venue_id=new.venue_id and new.kind='booking'
  ) recipients join venue_push_devices d using(user_id)
  join profiles p on p.id=d.user_id and not p.is_banned
  ;
  return new;
end $$;
revoke all on function public.queue_front_desk_push() from public,anon,authenticated;
create trigger queue_front_desk_push after insert on public.venue_live_events
  for each row execute function public.queue_front_desk_push();

-- The minute job wakes the worker only when a push is due and both Vault secrets exist.
create extension if not exists pg_net with schema extensions;
select cron.schedule('front-desk-push','* * * * *',$job$
  with tick as (select floor(extract(epoch from now()) / 60)::bigint::text as minute)
  select net.http_post(
    url := target.decrypted_secret,
    headers := jsonb_build_object('x-desk-minute', tick.minute, 'x-desk-signature',
      encode(extensions.hmac('front-desk-push:' || tick.minute, token.decrypted_secret, 'sha256'),'hex')),
    timeout_milliseconds := 20000
  )
  from vault.decrypted_secrets target cross join vault.decrypted_secrets token cross join tick
  where target.name='front_desk_push_url' and token.name='front_desk_push_secret'
    and exists (select from public.notification_outbox where event='front_desk_push'
      and status='pending' and next_attempt_at<=now());
$job$);

commit;
