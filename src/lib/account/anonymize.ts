import { createAdminClient } from "@/lib/supabase/server"

/**
 * Baja de cuenta (3.3): anonimiza, no borra.
 *
 * `bookings.user_id` y `reviews.user_id` referencian `profiles(id)` con
 * ON DELETE RESTRICT (001) — son historial contable y de reputación que se
 * conserva. Por eso la fila de `profiles` sobrevive, vaciada, y solo se borra
 * el login. La 040 desacopló `profiles.id` de `auth.users(id)` para que eso
 * sea posible: antes, borrar de auth.users disparaba un CASCADE sobre
 * profiles que chocaba con esos mismos RESTRICT y abortaba todo.
 *
 * Orden deliberado: todo lo reversible primero, `auth.admin.deleteUser` al
 * final. Si algo de arriba falla, la cuenta sigue existiendo y se puede
 * reintentar; una vez borrado el login no hay vuelta atrás.
 *
 * Recibe `userId` en vez de leerlo de la sesión porque tiene dos llamadores
 * con identidades distintas: la baja desde el perfil (3.2, sesión propia) y
 * la confirmación por email del botón público de la home (3.2 sin login,
 * identidad probada por posesión del link, no por cookie).
 */
export async function anonymizeProfile(userId: string): Promise<{ ok: boolean; error?: string }> {
  const admin = createAdminClient()

  const { data: messagesWithImages, error: msgError } = await admin
    .from("messages")
    .select("image_url")
    .eq("sender_id", userId)
    .not("image_url", "is", null)

  if (msgError) {
    console.error("[anonymizeProfile] no se pudieron leer los mensajes con imagen:", msgError)
    return { ok: false, error: "No se pudo procesar la baja. Intentá de nuevo." }
  }

  const paths = (messagesWithImages || []).map((m) => m.image_url).filter((p): p is string => !!p)
  if (paths.length > 0) {
    const { error: removeError } = await admin.storage.from("chat-images").remove(paths)
    if (removeError) {
      console.error("[anonymizeProfile] no se pudieron borrar imágenes de storage:", removeError)
      return { ok: false, error: "No se pudo procesar la baja. Intentá de nuevo." }
    }

    const { error: clearImagesError } = await admin
      .from("messages")
      .update({ image_url: null })
      .eq("sender_id", userId)
      .not("image_url", "is", null)
    if (clearImagesError) {
      console.error("[anonymizeProfile] no se pudo limpiar image_url:", clearImagesError)
      return { ok: false, error: "No se pudo procesar la baja. Intentá de nuevo." }
    }
  }

  const { error: reviewsError } = await admin
    .from("reviews")
    .update({ comment: null, venue_response: null })
    .eq("user_id", userId)
  if (reviewsError) {
    console.error("[anonymizeProfile] no se pudieron anonimizar las reseñas:", reviewsError)
    return { ok: false, error: "No se pudo procesar la baja. Intentá de nuevo." }
  }

  const { error: profileError } = await admin
    .from("profiles")
    .update({
      full_name: null,
      email: null,
      phone: null,
      avatar_url: null,
      deleted_at: new Date().toISOString(),
    })
    .eq("id", userId)
  if (profileError) {
    console.error("[anonymizeProfile] no se pudo anonimizar el perfil:", profileError)
    return { ok: false, error: "No se pudo procesar la baja. Intentá de nuevo." }
  }

  const { error: authError } = await admin.auth.admin.deleteUser(userId)
  if (authError) {
    console.error("[anonymizeProfile] no se pudo borrar de auth.users:", authError)
    return { ok: false, error: "Se anonimizaron tus datos, pero no se pudo cerrar el login. Contactanos para completar la baja." }
  }

  return { ok: true }
}
