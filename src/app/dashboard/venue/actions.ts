
"use server"

import { createClient } from "@/lib/supabase/server"
import { revalidatePath } from "next/cache"
import { disconnectVenueMp } from "@/lib/mercadopago/oauth"

export async function updateVenueProfile(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("No autenticado")

  const venueId = formData.get("venue_id") as string
  const name = formData.get("name") as string
  const phone = formData.get("phone") as string
  const description = formData.get("description") as string
  const address = formData.get("address") as string
  const city = formData.get("city") as string
  const manualLat = formData.get("latitude") as string
  const manualLng = formData.get("longitude") as string

  // Geocoding simple con Nominatim
  let latitude = manualLat ? parseFloat(manualLat) : null
  let longitude = manualLng ? parseFloat(manualLng) : null

  if (address && city && latitude === null && longitude === null) {
    try {
      const q = encodeURIComponent(`${address}, ${city}, Argentina`)
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${q}`, {
        headers: { 'User-Agent': 'El Potrero MVP' }
      })
      const data = await res.json()
      if (data && data.length > 0) {
        latitude = parseFloat(data[0].lat)
        longitude = parseFloat(data[0].lon)
      }
    } catch (e) {
      console.error("Geocoding failed", e)
    }
  }

  // Validar permisos
  const { data: venue } = await supabase.from("venues")
    .select("owner_id")
    .eq("id", venueId)
    .single()

  if (!venue || venue.owner_id !== user.id) {
    throw new Error("No autorizado")
  }

  const payload: import("@/types/database").Database["public"]["Tables"]["venues"]["Update"] = { name, phone, description, address, city }
  if (latitude !== null && longitude !== null) {
    payload.latitude = latitude
    payload.longitude = longitude
  }

  const { error } = await supabase.from("venues")
    .update(payload)
    .eq("id", venueId)

  if (error) {
    throw new Error(error.message)
  }

  revalidatePath('/dashboard', 'layout')
}

export async function updateVenuePaymentSettings(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("No autenticado")

  const venueId = formData.get("venue_id") as string
  const require_deposit = formData.get("require_deposit") === "on"
  // AGENTS.md: "Seña (deposit): 30% minimum of total price, always paid
  // digitally". Clamp al rango [30, 100] — nunca hubo piso antes de esto.
  const rawDepositPercentage = parseInt(formData.get("deposit_percentage") as string) || 30
  const deposit_percentage = Math.min(100, Math.max(30, rawDepositPercentage))

  // Validar permisos
  const { data: venue } = await supabase.from("venues")
    .select("owner_id")
    .eq("id", venueId)
    .single()

  if (!venue || venue.owner_id !== user.id) {
    throw new Error("No autorizado")
  }

  const { error } = await supabase.from("venues")
    .update({ require_deposit, deposit_percentage })
    .eq("id", venueId)

  if (error) {
    throw new Error(error.message)
  }

  revalidatePath('/dashboard', 'layout')
}

/**
 * Guarda el alias / CBU donde los jugadores transfieren la seña.
 *
 * Vive en `venue_payment_details` (027) y no en `venues` porque `venues` se lee
 * públicamente: poner el CBU ahí lo expondría en la ficha del complejo.
 */
export async function updateVenueTransferDetails(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("No autenticado")

  const venueId = formData.get("venue_id") as string
  const alias = ((formData.get("alias") as string) || "").trim()
  const cbu = ((formData.get("cbu") as string) || "").trim().replace(/\s/g, "")
  const holder_name = ((formData.get("holder_name") as string) || "").trim()
  const bank_name = ((formData.get("bank_name") as string) || "").trim()

  if (!alias && !cbu) {
    throw new Error("Cargá al menos un alias o un CBU para poder recibir transferencias")
  }
  if (cbu && !/^\d{22}$/.test(cbu)) {
    throw new Error("El CBU debe tener exactamente 22 dígitos")
  }

  const { data: venue } = await supabase.from("venues")
    .select("owner_id")
    .eq("id", venueId)
    .single()

  if (!venue || venue.owner_id !== user.id) {
    throw new Error("No autorizado")
  }

  const { error } = await supabase.from("venue_payment_details")
    .upsert({
      venue_id: venueId,
      alias: alias || null,
      cbu: cbu || null,
      holder_name: holder_name || null,
      bank_name: bank_name || null
    }, { onConflict: "venue_id" })

  if (error) {
    console.error("updateVenueTransferDetails error:", error)
    throw new Error("No se pudieron guardar los datos de transferencia")
  }

  revalidatePath('/dashboard', 'layout')
}

export async function disconnectVenueMercadoPago(venueId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("No autenticado")

  const { data: venue } = await supabase.from("venues")
    .select("owner_id")
    .eq("id", venueId)
    .single()

  if (!venue || venue.owner_id !== user.id) {
    throw new Error("No autorizado")
  }

  await disconnectVenueMp(venueId)
  revalidatePath('/dashboard', 'layout')
}
