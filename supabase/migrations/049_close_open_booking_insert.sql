-- Migración 049: cerrar el insert abierto de reservas y los campos de cobro
-- que el jugador podía escribir.
--
-- 1. INSERT abierto. La policy "Authenticated users can insert bookings"
--    (002_rls_policies.sql:77) solo exigía user_id = auth.uid(), y
--    protect_booking_fields (014 → 018 → 021) es BEFORE UPDATE: no mira el
--    INSERT. Cualquier usuario logueado podía hacer POST a /rest/v1/bookings
--    con status = 'confirmed', payment_status = 'paid' y total_price = 0 en
--    cualquier cancha y horario, y quedarse con el turno sin pasar por Mercado
--    Pago. El cron de la 023 después la pasaba a 'completed', y con eso podía
--    dejar reseña.
--
-- 2. mp_payment_id escribible. cancelBooking (src/lib/booking/actions.ts)
--    reembolsa el TOTAL del pago que figura en booking.mp_payment_id con el
--    token OAuth del complejo. El jugador podía escribir ese campo en el insert
--    (punto 1) y en el UPDATE de su propia reserva, porque la rama de jugador de
--    protect_booking_fields no lo protegía. Copiando el id de un pago propio en
--    otra reserva y cancelándola, MP devolvía la plata y la reserva original
--    seguía 'paid'.
--
-- Quién inserta en bookings después de esta migración:
--   - createPendingBooking (src/lib/booking/create-pending-booking.ts) usa
--     service_role, que no pasa por RLS. Es el único que fija precio y seña.
--   - La página de reserva (src/app/(main)/booking/[courtId]/page.tsx) crea la
--     reserva temporal con el cliente del jugador: status y payment_status
--     'pending', sin deposit_method ni mp_payment_id. Lo cubre la policy del
--     jugador. El precio que pone se reescribe en createPendingBooking antes de
--     cobrar.
--   - createManualBooking (src/app/dashboard/schedule/actions.ts) inserta con
--     el cliente del dueño: source = 'manual' en una cancha de un complejo suyo.
--     Lo cubre la policy del dueño.
--
-- Probado en test/integration/rls-bookings-insert.test.ts contra Supabase local.

-- ---------------------------------------------------------------------------
-- 1. INSERT
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can insert bookings" ON public.bookings;

-- Jugador: solo la reserva temporal del flujo de la plataforma. Los campos que
-- deciden cobro y vencimiento los escribe el servidor con service_role:
-- deposit_method define si el cron la libera a los 15 minutos o a las 3 horas
-- (036), y mp_payment_id es el pago que reembolsa cancelBooking.
DROP POLICY IF EXISTS "Players can insert their own pending bookings" ON public.bookings;
CREATE POLICY "Players can insert their own pending bookings" ON public.bookings
FOR INSERT TO authenticated
WITH CHECK (
    user_id = auth.uid()
    AND source = 'platform'
    AND status = 'pending'
    AND payment_status = 'pending'
    AND mp_payment_id IS NULL
    AND deposit_method IS NULL
);

-- Dueño: reserva manual en una cancha de un complejo suyo. La cancha se ata a
-- la fila nueva (bookings.court_id), no a un parámetro: es el error de la
-- policy de reseñas que arregló la 024.
DROP POLICY IF EXISTS "Venue owners can insert manual bookings on their courts" ON public.bookings;
CREATE POLICY "Venue owners can insert manual bookings on their courts" ON public.bookings
FOR INSERT TO authenticated
WITH CHECK (
    user_id = auth.uid()
    AND source = 'manual'
    AND EXISTS (
        SELECT 1
        FROM public.courts c
        JOIN public.venues v ON v.id = c.venue_id
        WHERE c.id = bookings.court_id
          AND v.owner_id = auth.uid()
    )
);

-- ---------------------------------------------------------------------------
-- 2. UPDATE: la rama de jugador de protect_booking_fields
--
-- Igual que la versión de la 021, más mp_payment_id, deposit_method y
-- transfer_reported_at. Ningún flujo de la app los escribe con el cliente del
-- jugador: el webhook de MP, createPendingBooking y el aviso de transferencia
-- (src/app/actions/transfer.ts) usan service_role.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_booking_fields()
RETURNS TRIGGER AS $$
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF public.is_platform_admin() THEN
    RETURN NEW;
  END IF;

  -- Venue owner bypass is evaluated against OLD.court_id, not NEW.court_id:
  -- otherwise an attacker could move a booking they don't administer onto a
  -- court they DO own, and the check below would wrongly let it through.
  IF EXISTS (
      SELECT 1 FROM public.courts c
      JOIN public.venues v ON c.venue_id = v.id
      WHERE c.id = OLD.court_id AND v.owner_id = auth.uid()
  ) THEN
    RETURN NEW;
  END IF;

  -- Player checks:

  IF NEW.payment_status IS DISTINCT FROM OLD.payment_status THEN
    RAISE EXCEPTION 'Unauthorized: Cannot modify payment status';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status != 'cancelled' THEN
      RAISE EXCEPTION 'Unauthorized: Can only change status to cancelled';
    END IF;
  END IF;

  IF NEW.total_price IS DISTINCT FROM OLD.total_price OR NEW.deposit_amount IS DISTINCT FROM OLD.deposit_amount THEN
    RAISE EXCEPTION 'Unauthorized: Cannot modify pricing';
  END IF;

  IF NEW.booking_date IS DISTINCT FROM OLD.booking_date OR NEW.start_time IS DISTINCT FROM OLD.start_time OR NEW.end_time IS DISTINCT FROM OLD.end_time THEN
    RAISE EXCEPTION 'Unauthorized: Cannot reschedule directly. Use the rescheduleBooking action.';
  END IF;

  IF NEW.is_rescheduled IS DISTINCT FROM OLD.is_rescheduled THEN
    RAISE EXCEPTION 'Unauthorized: Cannot modify is_rescheduled flag';
  END IF;

  IF NEW.court_id IS DISTINCT FROM OLD.court_id THEN
    RAISE EXCEPTION 'Unauthorized: Cannot move a booking to a different court';
  END IF;

  IF NEW.source IS DISTINCT FROM OLD.source THEN
    RAISE EXCEPTION 'Unauthorized: Cannot change booking source';
  END IF;

  -- 049: campos de cobro. mp_payment_id es el pago que reembolsa cancelBooking.
  IF NEW.mp_payment_id IS DISTINCT FROM OLD.mp_payment_id THEN
    RAISE EXCEPTION 'Unauthorized: Cannot modify mp_payment_id';
  END IF;

  IF NEW.deposit_method IS DISTINCT FROM OLD.deposit_method THEN
    RAISE EXCEPTION 'Unauthorized: Cannot modify deposit_method';
  END IF;

  IF NEW.transfer_reported_at IS DISTINCT FROM OLD.transfer_reported_at THEN
    RAISE EXCEPTION 'Unauthorized: Cannot modify transfer_reported_at';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;
