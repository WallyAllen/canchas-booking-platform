"use server"

import { headers } from "next/headers"
import { createClient, createAdminClient } from "@/lib/supabase/server"
import { VENUE_B2B_AGREEMENT } from "@/lib/legal/identity"
import { clientIpFrom } from "@/lib/legal/record-consent"

export async function createVenueWithAgreement(formData: FormData): Promise<{ ok: true; venueId: string } | { ok: false; error: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { ok: false, error: "Debés iniciar sesión para dar de alta tu complejo." }
  }

  const acceptedB2b = formData.get("accepted_b2b") === "on"
  if (!acceptedB2b) {
    return { ok: false, error: "Debés aceptar el Acuerdo Comercial para Complejos antes de crear tu predio." }
  }

  const name = ((formData.get("name") as string) || "").trim()
  const address = ((formData.get("address") as string) || "").trim()
  const city = ((formData.get("city") as string) || "La Plata").trim()
  const latRaw = formData.get("latitude") as string | null
  const lngRaw = formData.get("longitude") as string | null
  const latitude = latRaw ? parseFloat(latRaw) : null
  const longitude = lngRaw ? parseFloat(lngRaw) : null

  if (!name || !address) {
    return { ok: false, error: "Completá el nombre y la dirección del complejo." }
  }

  const admin = createAdminClient()
  const now = new Date().toISOString()
  const reqHeaders = await headers()
  const ip = clientIpFrom(reqHeaders)
  const userAgent = reqHeaders.get("user-agent")

  // 1. Registrar la prueba de aceptación del Acuerdo B2B en `user_consents`
  const { error: consentError } = await admin.from("user_consents").insert({
    user_id: user.id,
    kind: "acuerdo_complejo",
    granted: true,
    document_version: VENUE_B2B_AGREEMENT.version,
    document_sha256: VENUE_B2B_AGREEMENT.sha256,
    checkbox_text: VENUE_B2B_AGREEMENT.checkboxText,
    occurred_at: now,
    ip,
    user_agent: userAgent,
  })

  if (consentError) {
    console.error("createVenueWithAgreement: error guardando consentimiento B2B", consentError)
    return { ok: false, error: "No se pudo registrar la aceptación del acuerdo. Intentá de nuevo." }
  }

  // 2. Crear el complejo con la marca de aceptación del acuerdo B2B
  const { data: venue, error: venueError } = await admin.from("venues").insert({
    owner_id: user.id,
    name,
    address,
    city,
    latitude: latitude && !Number.isNaN(latitude) ? latitude : null,
    longitude: longitude && !Number.isNaN(longitude) ? longitude : null,
    b2b_agreement_accepted_at: now,
    b2b_agreement_version: VENUE_B2B_AGREEMENT.version,
  }).select("id").single()

  if (venueError) {
    console.error("createVenueWithAgreement: error creando complejo", venueError)
    return { ok: false, error: "No se pudo crear el complejo: " + venueError.message }
  }

  // 3. Promover el rol de 'player' a 'venue_admin' (sin tocar 'platform_admin')
  // para que el Header muestre el acceso directo a "Mi Complejo".
  const { error: roleError } = await admin
    .from("profiles")
    .update({ role: "venue_admin" })
    .eq("id", user.id)
    .eq("role", "player")

  if (roleError) {
    console.error("createVenueWithAgreement: no se pudo actualizar rol a venue_admin", roleError)
  }

  return { ok: true, venueId: venue.id }
}
