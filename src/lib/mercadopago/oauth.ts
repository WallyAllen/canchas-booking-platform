import crypto from 'crypto'
import { createAdminClient } from '@/lib/supabase/server'

const MP_AUTH_BASE_URL = 'https://auth.mercadopago.com.ar/authorization'
const MP_OAUTH_TOKEN_URL = 'https://api.mercadopago.com/oauth/token'
const STATE_TTL_MS = 10 * 60 * 1000 // 10 minutos
const REFRESH_MARGIN_MS = 24 * 60 * 60 * 1000 // Renovar si vence en menos de 24h

export interface MpOAuthTokenResponse {
  access_token: string
  token_type: string
  expires_in: number
  scope: string
  user_id: number
  refresh_token: string
  public_key?: string
}

function getEncryptionKey(): Buffer {
  const rawSecret =
    process.env.MP_TOKEN_ENCRYPTION_KEY ||
    process.env.MP_CLIENT_SECRET ||
    (process.env.NODE_ENV !== 'production' ? 'dev-only-mp-token-encryption-key-el-potrero' : '')

  if (!rawSecret) {
    throw new Error('Falta MP_TOKEN_ENCRYPTION_KEY en el entorno de producción')
  }

  return crypto.createHash('sha256').update(rawSecret, 'utf8').digest()
}

/**
 * Cifra un token con AES-256-GCM. Formato: `iv:authTag:ciphertext` en base64url.
 */
export function encryptToken(plaintext: string): string {
  const key = getEncryptionKey()
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  const authTag = cipher.getAuthTag()

  return `${iv.toString('base64url')}:${authTag.toString('base64url')}:${encrypted.toString('base64url')}`
}

/**
 * Descifra un token cifrado con `encryptToken`.
 */
export function decryptToken(payload: string): string {
  const parts = payload.split(':')
  if (parts.length !== 3) {
    throw new Error('Formato de token cifrado inválido')
  }
  const [ivB64, tagB64, dataB64] = parts
  const key = getEncryptionKey()
  const iv = Buffer.from(ivB64, 'base64url')
  const authTag = Buffer.from(tagB64, 'base64url')
  const encrypted = Buffer.from(dataB64, 'base64url')

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAuthTag(authTag)
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()])
  return decrypted.toString('utf8')
}

export interface OAuthStatePayload {
  venueId: string
  userId: string
  iat: number
}

/**
 * Firma el parámetro `state` de OAuth con HMAC-SHA256 para evitar CSRF.
 */
export function createOAuthState(venueId: string, userId: string): string {
  const payload: OAuthStatePayload = {
    venueId,
    userId,
    iat: Date.now(),
  }
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const sig = crypto
    .createHmac('sha256', getEncryptionKey())
    .update(encoded)
    .digest('base64url')
  return `${encoded}.${sig}`
}

export function verifyOAuthState(state: string): OAuthStatePayload | null {
  const parts = state.split('.')
  if (parts.length !== 2) return null
  const [encoded, sig] = parts

  const expectedSig = crypto
    .createHmac('sha256', getEncryptionKey())
    .update(encoded)
    .digest('base64url')

  const sigBuf = Buffer.from(sig)
  const expectedBuf = Buffer.from(expectedSig)
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as OAuthStatePayload
    if (!parsed.venueId || !parsed.userId || typeof parsed.iat !== 'number') {
      return null
    }
    if (Date.now() - parsed.iat > STATE_TTL_MS) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function getMercadoPagoRedirectUri(): string {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
  return `${baseUrl}/api/mercadopago/oauth/callback`
}

export function isMercadoPagoOAuthConfigured(): boolean {
  return Boolean(process.env.MP_CLIENT_ID && process.env.MP_CLIENT_SECRET)
}

export function buildMercadoPagoAuthorizeUrl(state: string): string {
  const clientId = process.env.MP_CLIENT_ID
  const redirectUri = getMercadoPagoRedirectUri()

  // En desarrollo local sin credenciales OAuth de MP registradas, redirigimos
  // directo al callback con un código simulado para poder probar todo el flujo.
  if (!clientId && process.env.NODE_ENV !== 'production') {
    const callbackUrl = new URL(redirectUri)
    callbackUrl.searchParams.set('code', 'DEV_MOCK_MP_OAUTH_CODE')
    callbackUrl.searchParams.set('state', state)
    return callbackUrl.toString()
  }

  if (!clientId) {
    throw new Error('MP_CLIENT_ID no está configurado')
  }

  const url = new URL(MP_AUTH_BASE_URL)
  url.searchParams.set('client_id', clientId)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('platform_id', 'mp')
  url.searchParams.set('state', state)
  url.searchParams.set('redirect_uri', redirectUri)
  return url.toString()
}

export async function exchangeCodeForTokens(code: string): Promise<MpOAuthTokenResponse> {
  if (code === 'DEV_MOCK_MP_OAUTH_CODE' && process.env.NODE_ENV !== 'production') {
    return {
      access_token: 'TEST-mock-venue-access-token',
      token_type: 'bearer',
      expires_in: 15552000, // 180 días
      scope: 'offline_access read write',
      user_id: 999999999,
      refresh_token: 'TEST-mock-venue-refresh-token',
      public_key: 'TEST-mock-venue-public-key',
    }
  }

  const clientId = process.env.MP_CLIENT_ID
  const clientSecret = process.env.MP_CLIENT_SECRET
  if (!clientId || !clientSecret) {
    throw new Error('Faltan MP_CLIENT_ID o MP_CLIENT_SECRET')
  }

  const response = await fetch(MP_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'authorization_code',
      code,
      redirect_uri: getMercadoPagoRedirectUri(),
    }),
  })

  if (!response.ok) {
    const errText = await response.text().catch(() => '')
    console.error('Error en OAuth de Mercado Pago:', response.status, errText)
    throw new Error('Mercado Pago rechazó el canje del código de autorización')
  }

  return (await response.json()) as MpOAuthTokenResponse
}

async function refreshMercadoPagoToken(refreshToken: string): Promise<MpOAuthTokenResponse> {
  if (refreshToken === 'TEST-mock-venue-refresh-token' && process.env.NODE_ENV !== 'production') {
    return {
      access_token: 'TEST-mock-venue-access-token',
      token_type: 'bearer',
      expires_in: 15552000,
      scope: 'offline_access read write',
      user_id: 999999999,
      refresh_token: 'TEST-mock-venue-refresh-token',
    }
  }

  const clientId = process.env.MP_CLIENT_ID
  const clientSecret = process.env.MP_CLIENT_SECRET
  if (!clientId || !clientSecret) {
    throw new Error('Faltan MP_CLIENT_ID o MP_CLIENT_SECRET para renovar el token')
  }

  const response = await fetch(MP_OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    }),
  })

  if (!response.ok) {
    throw new Error('No se pudo renovar el token de Mercado Pago del complejo')
  }

  return (await response.json()) as MpOAuthTokenResponse
}

export async function saveVenueMpCredentials(venueId: string, tokenData: MpOAuthTokenResponse): Promise<void> {
  const adminSupabase = createAdminClient()
  const expiresAt = new Date(Date.now() + tokenData.expires_in * 1000).toISOString()

  const { error } = await adminSupabase
    .from('venue_mp_credentials')
    .upsert(
      {
        venue_id: venueId,
        mp_user_id: String(tokenData.user_id),
        access_token_encrypted: encryptToken(tokenData.access_token),
        refresh_token_encrypted: encryptToken(tokenData.refresh_token),
        public_key: tokenData.public_key ?? null,
        expires_at: expiresAt,
      },
      { onConflict: 'venue_id' }
    )

  if (error) {
    console.error('Error guardando credenciales MP del complejo:', error)
    throw new Error('No se pudieron guardar las credenciales de Mercado Pago')
  }

  // Asegurar que venues.mp_enabled quede en true incluso en un UPDATE de upsert
  await adminSupabase
    .from('venues')
    .update({ mp_enabled: true })
    .eq('id', venueId)
}

export async function disconnectVenueMp(venueId: string): Promise<void> {
  const adminSupabase = createAdminClient()
  const { error } = await adminSupabase
    .from('venue_mp_credentials')
    .delete()
    .eq('venue_id', venueId)

  if (error) {
    console.error('Error desvinculando MP del complejo:', error)
    throw new Error('No se pudo desvincular la cuenta de Mercado Pago')
  }

  await adminSupabase
    .from('venues')
    .update({ mp_enabled: false })
    .eq('id', venueId)
}

/**
 * Obtiene el `access_token` vigente de un complejo. Si está por vencer, lo
 * renueva automáticamente con `refresh_token`.
 */
export async function getVenueMpAccessToken(venueId: string): Promise<string | null> {
  const adminSupabase = createAdminClient()
  const { data: cred, error } = await adminSupabase
    .from('venue_mp_credentials')
    .select('access_token_encrypted, refresh_token_encrypted, expires_at')
    .eq('venue_id', venueId)
    .maybeSingle()

  if (error || !cred) {
    return null
  }

  const expiresAtMs = new Date(cred.expires_at).getTime()
  const needsRefresh = Number.isNaN(expiresAtMs) || expiresAtMs - Date.now() < REFRESH_MARGIN_MS

  if (!needsRefresh) {
    return decryptToken(cred.access_token_encrypted)
  }

  try {
    const refreshToken = decryptToken(cred.refresh_token_encrypted)
    const refreshed = await refreshMercadoPagoToken(refreshToken)
    await saveVenueMpCredentials(venueId, refreshed)
    return refreshed.access_token
  } catch (err) {
    console.error(`Error renovando token MP para venue ${venueId}:`, err)
    // Si aún no venció estrictamente, intentamos usar el actual como último recurso
    if (expiresAtMs > Date.now()) {
      return decryptToken(cred.access_token_encrypted)
    }
    return null
  }
}
