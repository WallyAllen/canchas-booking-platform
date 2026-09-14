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
 * A diferencia de `profiles`, la policy de UPDATE de `venues` (002) ya
 * incluye `OR public.is_platform_admin()`, así que esto no necesita
 * `createAdminClient()`: el cliente autenticado normal alcanza.
 */
async function setVenueActive(venueId: string, active: boolean) {
  const supabase = await createClient()
  const adminId = await assertPlatformAdmin(supabase)

  const { error } = await supabase.from("venues").update({ is_active: active }).eq("id", venueId)
  if (error) throw new Error("No se pudo actualizar el complejo: " + error.message)

  await logAdminAction(supabase, {
    adminId,
    action: active ? "reactivate_venue" : "suspend_venue",
    targetTable: "venues",
    targetId: venueId,
  })

  revalidatePath("/admin/venues")
}

export async function suspendVenue(venueId: string) {
  await setVenueActive(venueId, false)
}

export async function reactivateVenue(venueId: string) {
  await setVenueActive(venueId, true)
}
