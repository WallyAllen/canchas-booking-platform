-- Migración 036: se elimina el sistema de créditos
--
-- Los créditos existían como alternativa a la devolución en dinero cuando el
-- Usuario cancelaba con más de 6 horas de anticipación. Se eliminaron por dos
-- razones que se refuerzan entre sí:
--
--   1. Legal. Un crédito con vencimiento es defendible solo mientras exista
--      salida en dinero (art. 37 Ley 24.240). Sostener las dos vías obligaba a
--      mantener vencimientos, avisos previos y una ventana de reclamo posterior
--      —toda una maquinaria para una función que la devolución simple ya cubre.
--   2. Operativa. La Seña ahora se acredita directamente en la cuenta del
--      Complejo, así que la Plataforma no tiene el dinero con el cual emitir un
--      crédito. Quien devuelve es el Complejo, y devuelve plata.
--
-- Desde esta migración, toda cancelación con derecho a devolución deja la
-- reserva en payment_status = 'refunded', que es la señal para el Complejo.
--
-- Es idempotente: se puede correr de nuevo sin romper nada.

-- ---------------------------------------------------------------------------
-- 1. protect_profile_fields() deja de mirar credit_balance.
--
-- VA PRIMERO Y NO ES OPCIONAL. plpgsql resuelve los campos de NEW y OLD en
-- tiempo de ejecución, así que en cuanto se dropee la columna (paso 6) esta
-- función empezaría a fallar con "record NEW has no field credit_balance" en
-- CADA update de perfil: editar el perfil, cambiar la foto, y sobre todo la
-- anonimización de la baja de cuenta. Se reemplaza antes de tocar la tabla.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS TRIGGER AS $$
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF public.is_platform_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role THEN
    RAISE EXCEPTION 'Unauthorized: Cannot change role without platform_admin privileges';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- ---------------------------------------------------------------------------
-- 2. El cron deja de tocar créditos.
--
-- delete_abandoned_bookings (019 → 022 → 029 → 031 → 033) mezclaba dos cosas:
-- liberar créditos bloqueados y cancelar reservas abandonadas. Queda solo lo
-- segundo, con las mismas ventanas de la 033 —Mercado Pago 15 minutos,
-- transferencia 3 horas— y sin tocar 'awaiting_verification', que no entra
-- porque exige payment_status = 'pending'.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.delete_abandoned_bookings()
RETURNS void AS $$
BEGIN
  UPDATE public.bookings
  SET status = 'cancelled',
      cancelled_at = NOW(),
      cancelled_reason = 'payment_timeout'
  WHERE status = 'pending'
    AND payment_status = 'pending'
    AND (
      (COALESCE(deposit_method, 'mercadopago') <> 'transfer'
        AND created_at < NOW() - INTERVAL '15 minutes')
      OR
      (deposit_method = 'transfer'
        AND created_at < NOW() - INTERVAL '3 hours')
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

-- ---------------------------------------------------------------------------
-- 3. Las reservas que quedaron en 'credited' pasan a 'refunded'.
--
-- Hay que desactivar tr_protect_booking_fields para esto. El trigger bloquea
-- cualquier cambio de payment_status salvo que quien escriba sea service_role,
-- platform_admin o el dueño del complejo (migración 021). Desde el editor SQL
-- no hay JWT, así que auth.role() es NULL y la migración cae en la rama de
-- jugador, que es la que levanta "Unauthorized: Cannot modify payment status".
--
-- Se desactiva y se vuelve a activar en el acto. Si el script se cortara entre
-- las dos sentencias, reactivarlo a mano es:
--   ALTER TABLE public.bookings ENABLE TRIGGER tr_protect_booking_fields;
-- ---------------------------------------------------------------------------
ALTER TABLE public.bookings DISABLE TRIGGER tr_protect_booking_fields;

UPDATE public.bookings
SET payment_status = 'refunded'
WHERE payment_status = 'credited';

ALTER TABLE public.bookings ENABLE TRIGGER tr_protect_booking_fields;

-- ---------------------------------------------------------------------------
-- 4. Fuera 'credited' del CHECK. Va después del paso 3 o rechaza las filas.
-- ---------------------------------------------------------------------------
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_payment_status_check;

ALTER TABLE public.bookings
    ADD CONSTRAINT bookings_payment_status_check
    CHECK (payment_status IN ('pending', 'awaiting_verification', 'paid', 'refunded'));

-- ---------------------------------------------------------------------------
-- 5. Fuera la tabla. CASCADE se lleva índices, políticas RLS (002, 015) y la
--    FK locked_for_booking_id que apuntaba a bookings (019).
-- ---------------------------------------------------------------------------
DROP TABLE IF EXISTS public.credits CASCADE;

-- ---------------------------------------------------------------------------
-- 6. Fuera el saldo del perfil, que solo servía para mostrar créditos.
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles DROP COLUMN IF EXISTS credit_balance;