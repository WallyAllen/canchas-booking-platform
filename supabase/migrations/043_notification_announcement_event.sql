-- 043_notification_announcement_event.sql
--
-- 3.7: hoy `notify()`/`deliver()` son estrictamente "un evento, un usuario" —
-- `NotificationPayload.user` es un objeto, no una lista, y el propio CHECK de
-- esta columna (035) solo permite los 4 eventos transaccionales existentes.
-- Sin un evento masivo no se puede avisar un cambio de Términos con los diez
-- días de anticipación que promete la cláusula de versionado, ni cumplir el
-- plazo de un procedimiento de incidentes — las dos promesas más caras de
-- incumplir del paquete legal.
--
-- La solución NO es que `notification_outbox` acepte un array de usuarios: se
-- mantiene "una fila por destinatario" (así ya funciona el reintento con
-- backoff de `intentarEnvio`) y en la aplicación `notifyMany()` [ver
-- lib/notifications/index.ts] itera y encola una fila 'announcement' por
-- persona. Acá solo hace falta que la columna admita ese quinto valor.
ALTER TABLE public.notification_outbox DROP CONSTRAINT notification_outbox_event_check;
ALTER TABLE public.notification_outbox ADD CONSTRAINT notification_outbox_event_check
  CHECK (event IN ('booking_confirmed', 'booking_reminder', 'booking_cancelled', 'welcome', 'announcement'));
