-- 040_account_anonymization.sql
--
-- 3.3: la baja de cuenta anonimiza, no borra. El comentario de la 036 ya
-- avisaba que esto venía. El problema que hay que resolver primero es de
-- esquema, no de código de aplicación:
--
--   profiles.id       REFERENCES auth.users(id) ON DELETE CASCADE   (001)
--   bookings.user_id  REFERENCES profiles(id)   ON DELETE RESTRICT  (001)
--   reviews.user_id   REFERENCES profiles(id)   ON DELETE RESTRICT  (001)
--
-- Borrar de auth.users dispara el CASCADE sobre profiles, y ese DELETE de
-- profiles choca con el RESTRICT de bookings/reviews. Postgres aborta la
-- transacción ENTERA. En la práctica hoy es imposible borrar de auth.users a
-- cualquier usuario que alguna vez haya reservado o dejado una reseña — que
-- es exactamente a quién se le va a aplicar este botón. No es un caso límite,
-- es el caso de uso.
--
-- La corrección: profiles deja de depender de que exista un auth.users vivo.
-- La fila de profiles sobrevive, anonimizada, con las reservas y reseñas que
-- ya tenía; el login se borra aparte. La creación del perfil la sigue
-- garantizando `handle_new_user()` (001), que es un trigger independiente de
-- esta constraint.
ALTER TABLE public.profiles DROP CONSTRAINT profiles_id_fkey;

-- Marca de cuenta dada de baja. NULL mientras la cuenta está activa.
ALTER TABLE public.profiles ADD COLUMN deleted_at TIMESTAMPTZ;

-- "Vaciar" el email es parte de la anonimización — no tiene reemplazo válido,
-- así que dejar de exigirlo es lo correcto ahora que puede quedar vacío.
ALTER TABLE public.profiles ALTER COLUMN email DROP NOT NULL;

COMMENT ON COLUMN public.profiles.deleted_at IS
  'Cuenta dada de baja (3.3): full_name, email, phone y avatar_url quedan '
  'vacíos, y el login se borró de auth.users. bookings y reviews.rating se '
  'conservan intactos — son historial contable y de reputación, no datos de '
  'contacto. No usar para ocultar del producto: los JOIN existentes contra '
  'profiles ya devuelven filas vacías por sí solos.';
