import { describe, it, expect } from 'vitest'
import { createHash } from 'crypto'
import { readFileSync } from 'fs'
import { resolve } from 'path'
import { LEGAL_DOCUMENTS } from './documents'

describe('LEGAL_DOCUMENTS', () => {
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
