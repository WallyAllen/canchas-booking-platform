begin;

-- Return only operational data for the selected venue. The cash projection
-- retains its existing rules about what staff can see and collect today.
create function public.front_desk_agenda(p_venue uuid, p_day date)
returns table(
  court_id uuid, court_name text, starts_at timestamp, ends_at timestamp,
  kind text, booking_id uuid, fixed_turn_id uuid, label text, balance numeric,
  can_collect boolean, can_cancel boolean
)
language sql stable security definer set search_path = public, pg_temp as $$
  with access as materialized (
    select owns_operation_venue(p_venue) as owner
    where p_day between cash_today() and cash_today() + 90
      and (owns_operation_venue(p_venue) or is_venue_staff(p_venue))
  ), venue_courts as materialized (
    select c.id, c.name, a.owner
    from courts c cross join access a where c.venue_id = p_venue
  ), balances as materialized (
    select t.* from access cross join lateral cash_turns(p_venue, p_day) t
  ), cash as materialized (
    select p_day = cash_today() and front_desk_cash_open(p_venue) as writable from access
  ), entries as (
    select c.id, e.starts_at, e.ends_at,
      case when e.booking_id is null then 'blocked' when b.source = 'manual' then 'manual' else 'online' end as kind,
      e.booking_id, null::uuid as fixed_turn_id,
      coalesce(e.reason, b.manual_client_name, t.client_name) as label, t.balance,
      coalesce(k.writable and t.balance > 0, false) as can_collect,
      coalesce(b.source = 'manual' and b.status = 'confirmed' and b.booking_date >= cash_today()
        and b.payment_status = 'pending' and b.deposit_amount = 0 and b.mp_payment_id is null
        and not exists (
          select from venue_cash_entries x
          where x.venue_id = p_venue and x.booking_id = b.id and x.kind in ('balance', 'deposit')
            and not exists (select from venue_cash_entries undo where undo.reverses = x.id)
        ), false) as can_cancel
    from venue_courts c join court_calendar_entries e on e.court_id = c.id
    left join bookings b on b.id = e.booking_id
    left join balances t on t.booking_id = e.booking_id
    cross join cash k
    where tsrange(e.starts_at, e.ends_at, '[)') && tsrange(p_day::timestamp, (p_day + 1)::timestamp, '[)')
    union all
    select c.id, d.day + f.start_time, d.day + f.start_time + make_interval(mins => f.duration_minutes),
      'fixed', null, f.id, case when c.owner then f.client_name else t.client_name end, t.balance,
      coalesce(k.writable and t.balance > 0, false), false
    from venue_courts c join fixed_court_turns f on f.court_id = c.id
    cross join (values (p_day - 1), (p_day)) d(day)
    left join balances t on t.fixed_turn_id = f.id and t.occurrence_date = d.day
    cross join cash k
    where d.day between f.starts_on and coalesce(f.ends_on, 'infinity'::date)
      and (d.day - f.starts_on) % 7 = 0 and d.day <> all(f.skipped_on)
      and d.day + f.start_time + make_interval(mins => f.duration_minutes) > p_day::timestamp
    union all
    select c.id, s.starts_at, s.ends_at, 'free', null, null, null, null, false, false
    from venue_courts c cross join lateral court_day_slots(c.id, p_day) s
    where not exists (
      select from court_calendar_entries e where e.court_id = c.id
        and tsrange(e.starts_at, e.ends_at, '[)') && tsrange(s.starts_at, s.ends_at, '[)')
    ) and not exists (
      select from fixed_court_turns f where f.court_id = c.id and fixed_turn_hits(f, s.starts_at, s.ends_at)
    )
  )
  select c.id, c.name, e.starts_at, e.ends_at, coalesce(e.kind, 'closed'),
    e.booking_id, e.fixed_turn_id, e.label, e.balance,
    coalesce(e.can_collect, false), coalesce(e.can_cancel, false)
  from venue_courts c left join entries e on e.id = c.id
  order by c.name, c.id, e.starts_at;
$$;

-- Lock in the same order as write_venue_cash so a collection and a
-- cancellation cannot both succeed. Payment and refund state stay untouched.
create function public.front_desk_cancel_manual(p_venue uuid, p_booking uuid)
returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  reservation bookings;
begin
  if not (owns_operation_venue(p_venue) or is_venue_staff(p_venue)) then
    raise exception 'Complejo no autorizado' using errcode = '42501';
  end if;
  select b.* into reservation from bookings b join courts c on c.id = b.court_id
  where b.id = p_booking and c.venue_id = p_venue for update of b;
  if not found then raise exception 'Turno no autorizado' using errcode = '42501'; end if;
  if reservation.source = 'manual' and reservation.status = 'cancelled' then return null; end if;

  perform lock_venue_cash(p_venue);
  if reservation.source is distinct from 'manual' or reservation.status is distinct from 'confirmed'
    or reservation.booking_date < cash_today() or reservation.payment_status is distinct from 'pending'
    or reservation.deposit_amount is distinct from 0 or reservation.mp_payment_id is not null
    or exists (
      select from venue_cash_entries x
      where x.venue_id = p_venue and x.booking_id = p_booking and x.kind in ('balance', 'deposit')
        and not exists (select from venue_cash_entries undo where undo.reverses = x.id)
    ) then
    raise exception 'El turno cambió de estado o tiene un cobro registrado.' using errcode = '22023';
  end if;

  update bookings set status = 'cancelled', cancelled_at = now(), cancelled_reason = 'venue_manual'
  where id = p_booking;
  return reservation.court_id;
end;
$$;

revoke all on function public.front_desk_agenda(uuid, date), public.front_desk_cancel_manual(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.front_desk_agenda(uuid, date), public.front_desk_cancel_manual(uuid, uuid)
  to authenticated;

commit;
