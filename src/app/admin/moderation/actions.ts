"use server"

import { createClient } from "@/lib/supabase/server"
import { logAdminAction } from "@/lib/admin/audit-log"
import { revalidatePath } from "next/cache"

async function assertPlatformAdmin(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("No autenticado")

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single()

  if ((profileRow as { role: string } | null)?.role !== "platform_admin") {
    throw new Error("No autorizado")
  }

  return user.id
}

/**
 * `reviews` ya tiene policy de DELETE para autor o platform_admin (039), así
 * que esto no necesita `createAdminClient()`.
 */
export async function deleteReview(reviewId: string) {
  const supabase = await createClient()
  const adminId = await assertPlatformAdmin(supabase)

  const { error } = await supabase.from("reviews").delete().eq("id", reviewId)
  if (error) throw new Error("No se pudo eliminar la reseña: " + error.message)

  await logAdminAction(supabase, {
    adminId,
    action: "delete_review",
    targetTable: "reviews",
    targetId: reviewId,
  })

  revalidatePath("/admin/moderation")
}
