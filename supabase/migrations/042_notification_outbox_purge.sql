-- 042_notification_outbox_purge.sql
--
-- 3.6: `notification_outbox` (035) tiene `created_at` pero ningún TTL — crece
-- sin tope, y guarda payloads con nombre, correo y teléfono. La política de
-- privacidad promete un plazo de retención; sin este job la cláusula es falsa
-- por omisión de proceso.
--
-- Solo se borran filas resueltas (`sent`/`failed`); las `pending` quedan
-- fuera del filtro de edad porque todavía las puede tomar el reintento de
-- `intentarEnvio` — nunca deberían llegar a los 90 días, pero si algo quedó
-- trabado ahí, purgarlo a ciegas destruiría evidencia de un envío que nunca
-- se resolvió.
--
-- Molde: `cleanup_rate_limits` (034). Igual que aquella, es 100% SQL/pg_cron
-- porque no toca nada fuera de la base; la parte de purga que sí necesita la
-- API de Storage (imágenes de chat) va en una ruta HTTP aparte — pg_cron no
-- puede llamar a Storage.
CREATE OR REPLACE FUNCTION public.cleanup_notification_outbox()
RETURNS void AS $$
BEGIN
    DELETE FROM public.notification_outbox
    WHERE status IN ('sent', 'failed')
      AND created_at < NOW() - INTERVAL '90 days';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DO $$
BEGIN
  PERFORM cron.unschedule('cleanup-notification-outbox');
EXCEPTION WHEN OTHERS THEN
END $$;

SELECT cron.schedule('cleanup-notification-outbox', '23 3 * * *', 'SELECT public.cleanup_notification_outbox();');
