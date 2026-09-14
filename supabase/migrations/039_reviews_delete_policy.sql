-- 039_reviews_delete_policy.sql
--
-- `reviews` no tiene ninguna policy FOR DELETE (verificado: 001, 002, 015 y 024
-- solo tocan SELECT/INSERT/UPDATE). Con RLS default-deny, hoy es imposible
-- borrar una reseña por cualquier vía que no sea `service_role` directo — ni
-- el autor ni un administrador de la plataforma pueden hacerlo desde la app.
--
-- Deliberadamente NO se le da esta policy a `venue_admin`: dejar que el dueño
-- del complejo borre reseñas de su propia cancha invalida el sistema de
-- reputación (es juez y parte). Solo el autor, sobre su propia reseña, o
-- `platform_admin` para moderación.
CREATE POLICY "Authors and platform admins can delete reviews"
ON public.reviews
FOR DELETE
USING (user_id = auth.uid() OR public.is_platform_admin());
