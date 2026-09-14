"use server"

import { revalidateTag } from "next/cache"
import { createClient } from "@/lib/supabase/server"

/**
 * Borra una reseña propia. La autorización real la hace la policy RLS de 039
 * (`user_id = auth.uid() OR is_platform_admin()`) — esto solo dispara el
 * DELETE con el cliente de sesión (no admin) para que esa policy se aplique.
 *
 * La página de la cancha cachea las reseñas con el tag `venues` (`unstable_cache`
 * en `venue/[id]/page.tsx`); sin este `revalidateTag` la reseña borrada seguiría
 * viéndose hasta que venza el cache de una hora.
 */
export async function deleteReview(reviewId: string): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: "No autenticado" }

  const { error } = await supabase.from("reviews").delete().eq("id", reviewId)
  if (error) return { ok: false, error: error.message }

  revalidateTag("venues")
  return { ok: true }
}
