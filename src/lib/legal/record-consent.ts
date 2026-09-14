import { createHash } from "crypto"
import { createAdminClient } from "@/lib/supabase/server"
import { Database } from "@/types/database"
import { AGE_DECLARATION_VERSION, CONSENT_CHECKBOX_TEXT, INTL_TRANSFER_DOCUMENT, LEGAL_DOCUMENTS } from "@/lib/legal/documents"
import { PendingConsent } from "@/lib/legal/pending-consent"

type ConsentInsert = Database["public"]["Tables"]["user_consents"]["Insert"]
type ProfileUpdate = Database["public"]["Tables"]["profiles"]["Update"]

/**
 * Escribe la bitácora de consentimiento del lado del servidor — la prueba,
 * cláusula 5.4 de la Política de Privacidad. Nunca se llama con datos que
 * mande el cliente sin pasar antes por acá: usa el service_role porque
 * `protect_profile_fields` (037) bloquea estas columnas para cualquier otro rol.
 *
 * Idempotente por diseño: cada `kind` que ya está cacheado en `profiles` se
 * salta, así que llamarla en cada login no duplica filas en la bitácora
 * append-only. Nunca lanza — una falla acá no puede tumbar el login ni el
 * middleware; el interceptor de 2.4 es la red de seguridad si esto no llegó
 * a escribir.
 */
export async function recordPendingConsent(params: {
  userId: string
  consent: PendingConsent
  ip: string | null
  userAgent: string | null
}): Promise<void> {
  const { userId, consent, ip, userAgent } = params

  try {
    const admin = createAdminClient()

    const { data: profile, error: fetchError } = await admin
      .from("profiles")
      .select("terms_accepted_at, privacy_accepted_at, intl_transfer_consent_at, age_declared_at")
      .eq("id", userId)
      .single()

    if (fetchError || !profile) {
      console.error("recordPendingConsent: no se pudo leer el perfil", fetchError)
      return
    }

    const now = new Date().toISOString()
    const rows: ConsentInsert[] = []
    const profileUpdate: ProfileUpdate = {}

    if (consent.terms && !profile.terms_accepted_at) {
      rows.push({
        user_id: userId,
        kind: "terminos",
        granted: true,
        document_version: LEGAL_DOCUMENTS.terminos.version,
        document_sha256: LEGAL_DOCUMENTS.terminos.sha256,
        checkbox_text: CONSENT_CHECKBOX_TEXT.terminosYPrivacidad,
        occurred_at: now,
        ip,
        user_agent: userAgent,
      })
      profileUpdate.terms_accepted_at = now
      profileUpdate.terms_version = LEGAL_DOCUMENTS.terminos.version
    }

    if (consent.terms && !profile.privacy_accepted_at) {
      rows.push({
        user_id: userId,
        kind: "privacidad",
        granted: true,
        document_version: LEGAL_DOCUMENTS.privacidad.version,
        document_sha256: LEGAL_DOCUMENTS.privacidad.sha256,
        checkbox_text: CONSENT_CHECKBOX_TEXT.terminosYPrivacidad,
        occurred_at: now,
        ip,
        user_agent: userAgent,
      })
      profileUpdate.privacy_accepted_at = now
      profileUpdate.privacy_version = LEGAL_DOCUMENTS.privacidad.version
    }

    if (consent.intlTransfer && !profile.intl_transfer_consent_at) {
      rows.push({
        user_id: userId,
        kind: "transferencia_internacional",
        granted: true,
        document_version: INTL_TRANSFER_DOCUMENT.version,
        document_sha256: INTL_TRANSFER_DOCUMENT.sha256,
        checkbox_text: CONSENT_CHECKBOX_TEXT.transferenciaInternacional,
        occurred_at: now,
        ip,
        user_agent: userAgent,
      })
      profileUpdate.intl_transfer_consent_at = now
      profileUpdate.intl_transfer_version = INTL_TRANSFER_DOCUMENT.version
    }

    if (consent.ageDeclaration && !profile.age_declared_at) {
      rows.push({
        user_id: userId,
        kind: "mayoria_de_edad",
        granted: true,
        document_version: AGE_DECLARATION_VERSION,
        document_sha256: createHash("sha256").update(CONSENT_CHECKBOX_TEXT.mayoriaDeEdad).digest("hex"),
        checkbox_text: CONSENT_CHECKBOX_TEXT.mayoriaDeEdad,
        occurred_at: now,
        ip,
        user_agent: userAgent,
      })
      profileUpdate.age_declared_at = now
    }

    if (rows.length === 0) return

    const { error: insertError } = await admin.from("user_consents").insert(rows)
    if (insertError) {
      console.error("recordPendingConsent: no se pudo insertar en user_consents", insertError)
      return
    }

    const { error: updateError } = await admin.from("profiles").update(profileUpdate).eq("id", userId)
    if (updateError) {
      console.error("recordPendingConsent: no se pudo actualizar el caché en profiles", updateError)
    }
  } catch (error) {
    console.error("recordPendingConsent: error inesperado", error)
  }
}

/**
 * IP real detrás de proxies de Vercel; ver `identityFrom` en `lib/rate-limit.ts`.
 * Toma cualquier objeto tipo Headers: sirve tanto para `request.headers` en un
 * route handler como para `await headers()` en una server action.
 */
export function clientIpFrom(headers: { get(name: string): string | null }): string | null {
  const forwarded = headers.get("x-forwarded-for")
  return forwarded?.split(",")[0]?.trim() || headers.get("x-real-ip") || null
}
