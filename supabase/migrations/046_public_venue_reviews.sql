-- Migration 046: Vista pública de reseñas sin `user_id` (Cláusula 4.1 Privacidad)
--
-- Problema que cierra:
-- 1. `002_rls_policies.sql` tenía `CREATE POLICY "Reviews are viewable by everyone"
--    ON public.reviews FOR SELECT USING (true)`. Cualquier visitante (`anon`) o
--    dueño de complejo (`venue_admin`) podía consultar `SELECT user_id, venue_id
--    FROM public.reviews` y reconstruir en qué otros complejos jugó cada usuario.
-- 2. `public_user_profiles` (038) exponía `id` (el UUID del usuario) junto con
--    nombre y avatar para hacer join desde el cliente.
--
-- Solución:
-- 1. Vista `public.public_venue_reviews` (con `security_barrier = true`) que
--    expone únicamente `id`, `venue_id`, `rating`, `comment`, `venue_response`,
--    `created_at`, `author_name`, `author_avatar_url` e `is_mine`
--    (`r.user_id = auth.uid()`), SIN `user_id` ni `booking_id`.
-- 2. En `public.reviews`, se reemplaza la policy abierta de SELECT por una que
--    solo permite leer filas propias (`user_id = auth.uid()`) o a
--    `platform_admin`.
-- 3. Se revoca el acceso directo a `public.public_user_profiles` para `anon` y
--    `authenticated`, ya que `public_venue_reviews` resuelve nombre y avatar
--    internamente sin exponer el UUID del autor.

CREATE OR REPLACE VIEW public.public_venue_reviews AS
SELECT
    r.id                            AS id,
    r.venue_id                      AS venue_id,
    r.rating                        AS rating,
    r.comment                       AS comment,
    r.venue_response                AS venue_response,
    r.created_at                    AS created_at,
    p.full_name                     AS author_name,
    p.avatar_url                    AS author_avatar_url,
    COALESCE(r.user_id = auth.uid(), FALSE) AS is_mine
FROM public.reviews r
LEFT JOIN public.profiles p ON p.id = r.user_id;

ALTER VIEW public.public_venue_reviews SET (security_barrier = true);

COMMENT ON VIEW public.public_venue_reviews IS
  'Vista pública de reseñas sin user_id ni booking_id (Cláusula 4.1 de la '
  'Política de Privacidad). Evita correlacionar por UUID el historial de '
  'reservas de un jugador entre distintos complejos.';

GRANT SELECT ON public.public_venue_reviews TO anon, authenticated;

-- Cerrar SELECT abierto sobre `public.reviews`
DROP POLICY IF EXISTS "Reviews are viewable by everyone" ON public.reviews;
DROP POLICY IF EXISTS "Authors and platform admins can view reviews" ON public.reviews;

CREATE POLICY "Authors and platform admins can view reviews"
ON public.reviews
FOR SELECT
USING (user_id = auth.uid() OR public.is_platform_admin());

-- RPC para que el dueño del complejo responda una reseña de su cancha sin
-- necesitar permiso SELECT sobre `public.reviews` (y por ende sin ver user_id).
CREATE OR REPLACE FUNCTION public.reply_to_venue_review(
    p_review_id UUID,
    p_response TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'No autenticado';
    END IF;

    UPDATE public.reviews r
    SET venue_response = NULLIF(BTRIM(p_response), '')
    FROM public.venues v
    WHERE r.id = p_review_id
      AND v.id = r.venue_id
      AND v.owner_id = auth.uid();

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Reseña no encontrada o no pertenece a tu complejo';
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.reply_to_venue_review(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reply_to_venue_review(UUID, TEXT) TO authenticated;

-- Revocar lectura de `public_user_profiles` (exponía `id` de todos los autores)
REVOKE ALL ON public.public_user_profiles FROM PUBLIC, anon, authenticated;
