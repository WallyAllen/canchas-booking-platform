import { describe, it, expect } from 'vitest'
import { createHash } from 'crypto'
import { existsSync, readFileSync } from 'fs'
import { resolve } from 'path'
import { LEGAL_DOCUMENTS } from './documents'

// legal/ no está versionado (ver .gitignore). Donde no exista, este chequeo no
// corre; el hash se valida igual en cada lectura (load-legal-source.ts) y al
// subir los archivos (scripts/legal/upload-legal-docs.mjs).
const legalFilesPresent = Object.values(LEGAL_DOCUMENTS).every((doc) =>
  existsSync(resolve(process.cwd(), doc.sourcePath))
)

describe.skipIf(!legalFilesPresent)('LEGAL_DOCUMENTS', () => {
  it.each(Object.entries(LEGAL_DOCUMENTS))(
    '%s: el hash guardado coincide con el .md actual',
    (_name, doc) => {
      const content = readFileSync(resolve(process.cwd(), doc.sourcePath))
      const actual = createHash('sha256').update(content).digest('hex')
      expect(
        actual,
        `${doc.sourcePath} cambió: recalculá el hash y subí la versión en documents.ts`
      ).toBe(doc.sha256)
    }
  )
})
