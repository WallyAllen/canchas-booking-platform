"use server"

import { createClient } from "@/lib/supabase/server"
import { anonymizeProfile } from "@/lib/account/anonymize"

/** Baja de cuenta desde el perfil: la identidad la prueba la sesión activa. */
export async function deleteAccount(): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false, error: "No autenticado" }

  return anonymizeProfile(user.id)
}
