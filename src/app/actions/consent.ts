"use server"

import { headers } from "next/headers"
import { createClient } from "@/lib/supabase/server"
import { recordPendingConsent, clientIpFrom } from "@/lib/legal/record-consent"

/**
 * Pantalla de consentimiento para cuentas que ya existían cuando se agregó
 * este flujo (o a las que se les perdió la cookie en el ida y vuelta del
 * proveedor OAuth): nunca pasaron por las casillas de /login, así que
 * `middleware.ts` las intercepta hasta que pasan por acá. Cláusula 5.4.
 *
 * No redirige desde acá: el cliente decide adónde ir con el resultado, para no
 * depender de que un `redirect()` lanzado dentro de una server action
 * invocada directamente (no como `<form action>`) se propague como espera
 * quien la llama.
 */
export async function acceptIntlTransferConsent(): Promise<{ ok: boolean }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false }

  const headersList = await headers()
  await recordPendingConsent({
    userId: user.id,
    consent: { terms: false, intlTransfer: true, ageDeclaration: false },
    ip: clientIpFrom(headersList),
    userAgent: headersList.get("user-agent"),
  })

  return { ok: true }
}
