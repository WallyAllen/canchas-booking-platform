#!/usr/bin/env node
// Sube los textos legales de legal/ al bucket privado `legal-documents`.
//
//   node scripts/legal/upload-legal-docs.mjs --check
//     Solo verifica que el SHA-256 de cada archivo coincida con documents.ts.
//
//   node --experimental-websocket --env-file=.env.local scripts/legal/upload-legal-docs.mjs
//     Verifica, sube y vuelve a descargar cada objeto para compararlo.
//     El flag --experimental-websocket es necesario en Node 20 (supabase-js
//     necesita WebSocket global); en Node 22+ no hace falta.
//
// Si algún hash no coincide con documents.ts, no sube nada.

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import { createClient } from '@supabase/supabase-js'

const ROOT = resolve(import.meta.dirname, '..', '..')
const BUCKET = 'legal-documents'
const checkOnly = process.argv.includes('--check')

function fail(message) {
  console.error(`✗ ${message}`)
  process.exit(1)
}

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')

const documentsSource = readFileSync(resolve(ROOT, 'src/lib/legal/documents.ts'), 'utf8')
const entries = [
  ...documentsSource.matchAll(/sha256: '([0-9a-f]{64})',\s*sourcePath: '(legal\/[^']+)'/g),
].map(([, expected, sourcePath]) => ({ expected, sourcePath }))

if (entries.length === 0) {
  fail('No encontré entradas sha256/sourcePath en src/lib/legal/documents.ts')
}

const docs = entries.map(({ expected, sourcePath }) => {
  let bytes
  try {
    bytes = readFileSync(resolve(ROOT, sourcePath))
  } catch {
    fail(`Falta ${sourcePath}`)
  }
  const actual = sha256(bytes)
  if (actual !== expected) {
    fail(`${sourcePath}: hash distinto (esperado ${expected}, obtenido ${actual}). No subo nada.`)
  }
  console.log(`✓ ${sourcePath} (${bytes.length} bytes, sha256 ${actual})`)
  return { key: basename(sourcePath), bytes, sha256: actual }
})

if (checkOnly) {
  console.log('Hashes locales coinciden con documents.ts. --check: no se sube nada.')
  process.exit(0)
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !serviceKey) {
  fail('Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY. Corré el script con --env-file=.env.local')
}

const supabase = createClient(url, serviceKey, { auth: { persistSession: false } })
const bucket = supabase.storage.from(BUCKET)

for (const doc of docs) {
  const { error } = await bucket.upload(doc.key, doc.bytes, {
    contentType: 'text/markdown; charset=utf-8',
    upsert: true,
  })
  if (error) fail(`Error subiendo ${doc.key}: ${error.message}`)
}

for (const doc of docs) {
  const { data, error } = await bucket.download(doc.key)
  if (error || !data) fail(`No pude volver a descargar ${doc.key}: ${error?.message ?? 'sin datos'}`)
  const remote = sha256(Buffer.from(await data.arrayBuffer()))
  if (remote !== doc.sha256) fail(`${doc.key}: lo subido no coincide (remoto ${remote})`)
  console.log(`✓ subido y verificado: ${doc.key}`)
}
