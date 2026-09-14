-- 038_venue_booking_contacts.sql
--
-- Cláusula 4.1 de la Política de Privacidad: al Complejo se le ceden únicamente
-- el NOMBRE y el TELÉFONO del jugador que reservó.
--
-- El RLS de Postgres filtra FILAS, no COLUMNAS. Por eso la cláusula no se puede
-- cumplir con una política sobre public.profiles: cualquier política que le deje
-- ver la fila del jugador al dueño del complejo le deja ver también email,
-- avatar_url y role. El canal tiene que ser una vista que proyecte dos columnas.
--
-- Precondición que esta migración NO debe romper: la política SELECT de profiles
-- sigue siendo la de 015 (auth.uid() = id OR is_platform_admin()).
-- No agregar nunca una política de venue_admin sobre profiles.

-- 1. La vista de contacto. Un renglón por reserva del complejo de quien consulta.
CREATE OR REPLACE VIEW public.venue_booking_contacts AS
SELECT
    b.id        AS booking_id,
    c.venue_id  AS venue_id,
    p.full_name AS full_name,
    p.phone     AS phone
FROM public.bookings b
JOIN public.courts   c ON c.id = b.court_id
JOIN public.venues   v ON v.id = c.venue_id
JOIN public.profiles p ON p.id = b.user_id
WHERE b.source = 'platform'      -- las manuales llevan manual_client_name
  AND b.status <> 'cancelled'    -- minimización: turno caído, contacto de baja
  AND (v.owner_id = auth.uid() OR public.is_platform_admin());

-- SIN security_invoker, a propósito: con él, el RLS de profiles se aplicaría al
-- dueño del complejo y la vista devolvería cero filas — que es el bug de hoy.
-- El scoping va en el WHERE, con auth.uid(). security_barrier impide que un
-- predicado del llamador se evalúe antes que ese filtro.
ALTER VIEW public.venue_booking_contacts SET (security_barrier = true);

COMMENT ON VIEW public.venue_booking_contacts IS
  'Canal único de cesión de datos de contacto del jugador al Complejo. '
  'Cláusula 4.1 de la Política de Privacidad: solo full_name y phone, solo del '
  'jugador con reserva viva en el complejo de quien consulta. No agregar '
  'columnas sin modificar la cláusula 4.1 y la 12.3 de los Términos.';

REVOKE ALL ON public.venue_booking_contacts FROM PUBLIC, anon;
GRANT SELECT ON public.venue_booking_contacts TO authenticated;

-- 2. Cerrar public_user_profiles (015), que hoy expone id, full_name y
--    avatar_url de TODOS los usuarios a TODO el mundo, anónimos incluidos.
--    No se le puede poner security_invoker sin romper las reseñas públicas.
--    Se acota por filas a quienes efectivamente publicaron una reseña, que es
--    su único uso real.
CREATE OR REPLACE VIEW public.public_user_profiles AS
SELECT p.id, p.full_name, p.avatar_url
FROM public.profiles p
WHERE EXISTS (SELECT 1 FROM public.reviews r WHERE r.user_id = p.id);

ALTER VIEW public.public_user_profiles SET (security_barrier = true);

COMMENT ON VIEW public.public_user_profiles IS
  'Identidad pública para reseñas. Acotada a quienes publicaron una reseña: '
  'antes de la 038 exponía el padrón entero de usuarios a anon.';
