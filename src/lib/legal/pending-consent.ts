/**
 * Puente entre la casilla que el usuario tilda en /login (cliente) y la fila
 * que se escribe en user_consents al volver del proveedor OAuth (servidor).
 * Es la única forma de llevar ese estado, porque el proveedor externo hace una
 * navegación nueva de vuelta a /callback: nada de React state sobrevive.
 */
export const PENDING_CONSENT_COOKIE = "elpotrero_consent"

export interface PendingConsent {
  terms: boolean
  intlTransfer: boolean
  ageDeclaration: boolean
}

export function serializePendingConsent(consent: PendingConsent): string {
  return encodeURIComponent(JSON.stringify(consent))
}

export function parsePendingConsent(raw: string | undefined | null): PendingConsent | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(decodeURIComponent(raw))
    if (
      parsed &&
      typeof parsed.terms === "boolean" &&
      typeof parsed.intlTransfer === "boolean" &&
      typeof parsed.ageDeclaration === "boolean"
    ) {
      return parsed
    }
    return null
  } catch {
    return null
  }
}
