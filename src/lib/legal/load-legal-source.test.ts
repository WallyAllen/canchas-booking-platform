import { describe, it, expect, vi, beforeEach } from 'vitest'
import { existsSync, readFileSync } from 'fs'
import { resolve } from 'path'
import { LEGAL_DOCUMENTS } from './documents'
import { loadLegalSource } from './load-legal-source'

const { download, from } = vi.hoisted(() => {
  const download = vi.fn()
  const from = vi.fn(() => ({ download }))
  return { download, from }
})

vi.mock('@/lib/supabase/server', () => ({
  createAdminClient: () => ({ storage: { from } }),
}))

const terminos = LEGAL_DOCUMENTS.terminos
const localPath = resolve(process.cwd(), terminos.sourcePath)

describe('loadLegalSource', () => {
  beforeEach(() => {
    download.mockReset()
    from.mockClear()
  })

  it('rechaza rutas fuera de la allowlist sin tocar Storage', async () => {
    await expect(loadLegalSource('legal/otro.md')).rejects.toThrow('no permitido')
    expect(download).not.toHaveBeenCalled()
  })

  it('falla si Storage devuelve error', async () => {
    download.mockResolvedValue({ data: null, error: { message: 'Not found' } })
    await expect(loadLegalSource(terminos.sourcePath)).rejects.toThrow(
      'No se pudo cargar',
    )
  })

  it('falla si los bytes no coinciden con el hash firmado', async () => {
    download.mockResolvedValue({
      data: new Blob(['texto distinto al firmado']),
      error: null,
    })
    await expect(loadLegalSource(terminos.sourcePath)).rejects.toThrow(
      'no coincide con la versión firmada',
    )
  })

  // Va al final: un texto verificado queda en caché y los casos anteriores
  // dejarían de llamar a Storage.
  it.skipIf(!existsSync(localPath))(
    'devuelve el texto cuando el hash coincide',
    async () => {
      const bytes = readFileSync(localPath)
      download.mockResolvedValue({ data: new Blob([bytes]), error: null })
      const text = await loadLegalSource(terminos.sourcePath)
      expect(text).toBe(bytes.toString('utf8'))
    },
  )
})
