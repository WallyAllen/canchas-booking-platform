"use server"

import { headers } from "next/headers"
import { randomBytes } from "crypto"
import { createClient, createAdminClient } from "@/lib/supabase/server"
import { clientIpFrom } from "@/lib/legal/record-consent"
import { checkRateLimit } from "@/lib/rate-limit"
import { anonymizeProfile } from "@/lib/account/anonymize"
import {
  sendArrepentimientoAck,
  sendBajaServicioConfirm,
  sendBajaServicioNoAccount,
} from "@/lib/notifications/email"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"

/** Código corto para que la persona lo anote; el token del link va aparte y es largo a propósito. */
function generateTrackingCode(): string {
  return randomBytes(4).toString("hex").toUpperCase()
}

function generateConfirmToken(): string {
  return randomBytes(32).toString("base64url")
}

async function rateLimitOrError(action: string): Promise<string | null> {
  const headersList = await headers()
  const ip = clientIpFrom(headersList)
  const rate = await checkRateLimit({
    action,
    identity: ip ? `ip:${ip}` : "ip:desconocida",
    limit: 5,
    windowSeconds: 3600,
  })
  return rate.allowed ? null : "Demasiadas solicitudes. Esperá un momento antes de reintentar."
}

/**
 * 3.1 — Botón de Arrepentimiento. Solo el intake: recibe el pedido, genera el
 * código y avisa por correo dentro de las 24 horas (acá, de inmediato). La
 * resolución (qué se cancela, si corresponde reembolso) queda para gestión
 * manual del equipo — depende de cada caso y no está en el alcance de este
 * botón según Disp. 954/2025 arts. 1 y 5.
 */
export async function submitArrepentimiento(
  email: string,
  message: string
): Promise<{ ok: boolean; trackingCode?: string; error?: string }> {
  const trimmedEmail = email.trim().toLowerCase()
  if (!EMAIL_RE.test(trimmedEmail)) return { ok: false, error: "Ingresá un email válido." }

  const rateLimitError = await rateLimitOrError("arrepentimiento")
  if (rateLimitError) return { ok: false, error: rateLimitError }

  const headersList = await headers()
  const trackingCode = generateTrackingCode()
  const admin = createAdminClient()

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { error: insertError } = await admin.from("service_requests").insert({
    kind: "arrepentimiento",
    email: trimmedEmail,
    message: message.trim() || null,
    tracking_code: trackingCode,
    user_id: user?.id ?? null,
    ip: clientIpFrom(headersList),
    user_agent: headersList.get("user-agent"),
  })

  if (insertError) {
    console.error("[submitArrepentimiento] no se pudo registrar el pedido:", insertError)
    return { ok: false, error: "No se pudo procesar el pedido. Intentá de nuevo." }
  }

  try {
    await sendArrepentimientoAck(trimmedEmail, trackingCode)
  } catch (err) {
    console.error("[submitArrepentimiento] no se pudo enviar el correo:", err)
  }

  return { ok: true, trackingCode }
}

/**
 * 3.2 — Botón de Baja de Servicio, sin login. A diferencia del arrepentimiento,
 * esto SÍ ejecuta un cambio real sobre una cuenta, así que no alcanza con
 * "alguien tipeó un email": hace falta probar que es dueño de esa casilla.
 * El link de confirmación es esa prueba — el mismo patrón que un reset de
 * contraseña. Por eso la respuesta acá es siempre igual exista o no la
 * cuenta: quién esté probando emails al azar no se entera de cuáles están
 * registrados por la respuesta de esta pantalla (si acaso, por el contenido
 * del correo que le llega a esa casilla, que ya es sabida por su dueño).
 */
export async function submitBajaServicio(
  email: string
): Promise<{ ok: boolean; trackingCode?: string; error?: string }> {
  const trimmedEmail = email.trim().toLowerCase()
  if (!EMAIL_RE.test(trimmedEmail)) return { ok: false, error: "Ingresá un email válido." }

  const rateLimitError = await rateLimitOrError("baja-servicio")
  if (rateLimitError) return { ok: false, error: rateLimitError }

  const headersList = await headers()
  const trackingCode = generateTrackingCode()
  const confirmToken = generateConfirmToken()
  const admin = createAdminClient()

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { error: insertError } = await admin.from("service_requests").insert({
    kind: "baja_servicio",
    email: trimmedEmail,
    tracking_code: trackingCode,
    confirm_token: confirmToken,
    user_id: user?.id ?? null,
    ip: clientIpFrom(headersList),
    user_agent: headersList.get("user-agent"),
  })

  if (insertError) {
    console.error("[submitBajaServicio] no se pudo registrar el pedido:", insertError)
    return { ok: false, error: "No se pudo procesar el pedido. Intentá de nuevo." }
  }

  const { data: matchedProfile } = await admin
    .from("profiles")
    .select("id")
    .eq("email", trimmedEmail)
    .is("deleted_at", null)
    .maybeSingle()

  try {
    if (matchedProfile) {
      const confirmUrl = `${SITE_URL}/baja-de-servicio/confirmar?token=${confirmToken}`
      await sendBajaServicioConfirm(trimmedEmail, trackingCode, confirmUrl)
    } else {
      await sendBajaServicioNoAccount(trimmedEmail, trackingCode)
    }
  } catch (err) {
    console.error("[submitBajaServicio] no se pudo enviar el correo:", err)
  }

  return { ok: true, trackingCode }
}

/**
 * Solo lectura: para pintar la pantalla de confirmación sin ejecutar nada.
 *
 * La ejecución real (`confirmBajaServicio`) tiene que quedar detrás de un
 * clic, no de abrir el link. Un link de confirmación que actúa apenas se
 * carga la página es un patrón conocido de auto-explotación: escáneres de
 * seguridad de Gmail/Outlook siguen los links de un correo antes de que la
 * persona lo abra, y eso daría de baja la cuenta sin que nadie lo haya
 * pedido de verdad.
 */
export async function previewBajaServicio(token: string): Promise<{ valid: boolean; error?: string }> {
  const admin = createAdminClient()
  const { data: request, error } = await admin
    .from("service_requests")
    .select("status")
    .eq("confirm_token", token)
    .eq("kind", "baja_servicio")
    .maybeSingle()

  if (error || !request) return { valid: false, error: "El link no es válido." }
  if (request.status !== "pending") return { valid: false, error: "Esta solicitud ya fue procesada." }
  return { valid: true }
}

/** Confirma la baja pedida sin login: el token probó la identidad, esto ejecuta la anonimización (3.3). */
export async function confirmBajaServicio(token: string): Promise<{ ok: boolean; error?: string }> {
  const admin = createAdminClient()

  const { data: request, error: fetchError } = await admin
    .from("service_requests")
    .select("id, email, status")
    .eq("confirm_token", token)
    .eq("kind", "baja_servicio")
    .maybeSingle()

  if (fetchError || !request) return { ok: false, error: "El link no es válido." }
  if (request.status !== "pending") return { ok: false, error: "Esta solicitud ya fue procesada." }

  const { data: profile } = await admin
    .from("profiles")
    .select("id")
    .eq("email", request.email)
    .is("deleted_at", null)
    .maybeSingle()

  if (!profile) {
    await admin
      .from("service_requests")
      .update({ status: "failed", confirmed_at: new Date().toISOString() })
      .eq("id", request.id)
    return { ok: false, error: "No encontramos una cuenta con este correo." }
  }

  await admin
    .from("service_requests")
    .update({ status: "confirmed", confirmed_at: new Date().toISOString(), user_id: profile.id })
    .eq("id", request.id)

  const result = await anonymizeProfile(profile.id)

  await admin
    .from("service_requests")
    .update({ status: result.ok ? "completed" : "failed", completed_at: new Date().toISOString() })
    .eq("id", request.id)

  return result
}
