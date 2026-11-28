import { createHash } from 'crypto'
import path from 'path'
import { createAdminClient } from '@/lib/supabase/server'
import { LEGAL_DOCUMENTS } from './documents'

/**
 * Bucket privado donde viven los textos legales (migración 048). Sin policies:
 * solo service_role lo lee, y solo desde el servidor.
 *
 * Invariantes:
 * - Solo se leen rutas de la allowlist LEGAL_DOCUMENTS. Nunca llega a este
 *   módulo un path armado con input del usuario.
 * - El SHA-256 de los bytes descargados se compara con el de documents.ts antes
 *   de devolver el texto. Si no coincide, falla: no se muestra un texto distinto
 *   del que el usuario aceptó.
 */
const LEGAL_BUCKET = 'legal-documents'

const verifiedTexts = new Map<string, string>()

export async function loadLegalSource(sourcePath: string): Promise<string> {
  const entry = Object.values(LEGAL_DOCUMENTS).find(
    (doc) => doc.sourcePath === sourcePath,
  )
  if (!entry) {
    throw new Error(`Documento legal no permitido: ${sourcePath}`)
  }

  const cached = verifiedTexts.get(sourcePath)
  if (cached !== undefined) return cached

  const key = path.posix.basename(sourcePath)
  const { data, error } = await createAdminClient()
    .storage.from(LEGAL_BUCKET)
    .download(key)

  if (error || !data) {
    console.error(`[legal] no se pudo descargar ${key}:`, error?.message)
    throw new Error(`No se pudo cargar el documento legal ${key}`)
  }

  const bytes = Buffer.from(await data.arrayBuffer())
  const actual = createHash('sha256').update(bytes).digest('hex')
  if (actual !== entry.sha256) {
    console.error(
      `[legal] hash distinto para ${key}: esperado ${entry.sha256}, obtenido ${actual}`,
    )
    throw new Error(`El documento legal ${key} no coincide con la versión firmada`)
  }

  const text = bytes.toString('utf8')
  verifiedTexts.set(sourcePath, text)
  return text
}
