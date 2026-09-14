"use server"

import { createClient, createAdminClient } from "@/lib/supabase/server"
import { logAdminAction } from "@/lib/admin/audit-log"
import { revalidatePath } from "next/cache"

/**
 * Mismo motivo que en `admin/reconciliation/actions.ts`: el layout solo
 * controla el render de la página, no valida una Server Action.
 */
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
 * `profiles` solo tiene policy de UPDATE `auth.uid() = id` (002): un admin no
 * puede tocar la fila de otro usuario con el cliente autenticado normal, sin
 * importar lo que permita el trigger de 044. Por eso estas dos acciones
 * escriben con `createAdminClient()` (service role) recién después de haber
 * verificado el rol del que llama con el cliente normal.
 */
export async function makeVenueAdmin(userId: string) {
  const supabase = await createClient()
  const adminId = await assertPlatformAdmin(supabase)

  const { data: target } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .single()

  if (!target || target.role !== "player") {
    throw new Error("Solo se puede promover a un usuario con rol 'player'")
  }

  const admin = createAdminClient()
  const { error } = await admin.from("profiles").update({ role: "venue_admin" }).eq("id", userId)
  if (error) throw new Error("No se pudo cambiar el rol: " + error.message)

  await logAdminAction(supabase, {
    adminId,
    action: "make_venue_admin",
    targetTable: "profiles",
    targetId: userId,
  })

  revalidatePath("/admin/users")
}

async function setBanned(userId: string, banned: boolean) {
  const supabase = await createClient()
  const adminId = await assertPlatformAdmin(supabase)

  if (userId === adminId) {
    throw new Error("No podés banearte a vos mismo")
  }

  const { data: target } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .single()

  if (!target) throw new Error("Usuario no encontrado")
  if (target.role === "platform_admin") {
    throw new Error("No se puede banear a otro platform_admin")
  }

  const admin = createAdminClient()
  const { error } = await admin.from("profiles").update({ is_banned: banned }).eq("id", userId)
  if (error) throw new Error("No se pudo actualizar el estado: " + error.message)

  await logAdminAction(supabase, {
    adminId,
    action: banned ? "ban_user" : "unban_user",
    targetTable: "profiles",
    targetId: userId,
  })

  revalidatePath("/admin/users")
}

export async function banUser(userId: string) {
  await setBanned(userId, true)
}

export async function unbanUser(userId: string) {
  await setBanned(userId, false)
}
