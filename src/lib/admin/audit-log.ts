import type { createClient } from "@/lib/supabase/server"

/**
 * Registra una acción de admin en `admin_audit_log` (044).
 *
 * No lanza si falla: la bitácora es una mejora de trazabilidad, no una
 * condición para que la acción administrativa (ya aplicada cuando esto se
 * llama) sea válida. Si el insert fallara y esto tirara, un admin legítimo
 * quedaría bloqueado por un problema en el log, no en la acción en sí.
 */
export async function logAdminAction(
  supabase: Awaited<ReturnType<typeof createClient>>,
  params: {
    adminId: string
    action: string
    targetTable: string
    targetId?: string
    metadata?: Record<string, unknown>
  }
) {
  const { error } = await supabase.from("admin_audit_log").insert({
    admin_id: params.adminId,
    action: params.action,
    target_table: params.targetTable,
    target_id: params.targetId ?? null,
    metadata: params.metadata ?? {},
  })

  if (error) {
    console.error("No se pudo escribir en admin_audit_log:", error.message)
  }
}
