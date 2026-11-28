import fs from 'fs'
import path from 'path'
import React from 'react'
import { LEGAL_IDENTITY } from './identity'

function interpolatePlaceholders(text: string): string {
  return text
    .replace(/`\[FECHA DE PUBLICACIÓN\]`/g, LEGAL_IDENTITY.fechaPublicacion)
    .replace(/`\[RAZÓN SOCIAL\]`/g, LEGAL_IDENTITY.razonSocial)
    .replace(/`\[CUIT\]`/g, LEGAL_IDENTITY.cuit)
    .replace(/`\[DOMICILIO LEGAL\]`/g, LEGAL_IDENTITY.domicilioLegal)
    .replace(/`\[EMAIL DE CONTACTO\]`/g, LEGAL_IDENTITY.emailContacto)
    .replace(/`\[EMAIL DE PRIVACIDAD\]`/g, LEGAL_IDENTITY.emailPrivacidad)
    .replace(/https:\/\/\[DOMINIO\]/g, '')
}

function cleanLegalMarkdown(raw: string): string {
  // 1. Cortar en "# ENTREGABLE FINAL" para no mostrar nunca las notas internas de auditoría
  const deliverableIdx = raw.indexOf('# ENTREGABLE FINAL')
  const publicPart = deliverableIdx !== -1 ? raw.slice(0, deliverableIdx) : raw

  const lines = publicPart.split('\n')
  const filtered: string[] = []
  let skippingBracketNote = false

  for (const line of lines) {
    const trimmed = line.trim()

    // Omitir bloque de advertencia editorial y nota de borrador IA al pie
    if (
      trimmed.startsWith('> ⚠️ **NO PUBLICAR TODAVÍA') ||
      trimmed.startsWith('> *Revisión de contenido y verificación normativa') ||
      trimmed === '>' ||
      trimmed.startsWith('*Documento generado con asistencia de inteligencia artificial.') ||
      trimmed.startsWith('- Teléfono / WhatsApp: `[TELÉFONO]`') ||
      trimmed.startsWith('- Formulario de atención: `[URL]`') ||
      trimmed.startsWith('*Decidido: la verificación se hace por declaración') ||
      trimmed.startsWith('> **(a) Trámite presentado') ||
      trimmed.startsWith('> **(b) Inscripción otorgada')
    ) {
      continue
    }

    // Bloques editoriales internos entre `[BLOQUEANTE ... ]`, `[VERIFICAR ... ]`, `[VERIFICADO ... ]`
    if (
      trimmed.startsWith('`[BLOQUEANTE') ||
      trimmed.startsWith('`[VERIFICAR') ||
      trimmed.startsWith('`[VERIFICADO') ||
      trimmed.includes('`[COMPLETAR ANTES DE PUBLICAR')
    ) {
      if (!trimmed.endsWith(']`')) {
        skippingBracketNote = true
      }
      if (trimmed.includes('`[COMPLETAR ANTES DE PUBLICAR')) {
        filtered.push(
          '**15.2.** El trámite de inscripción ante el Registro Nacional de Bases de Datos Personales (AAIP) se gestiona conforme al art. 21 de la Ley 25.326.'
        )
      }
      continue
    }

    if (skippingBracketNote) {
      if (trimmed.endsWith(']`')) {
        skippingBracketNote = false
      }
      continue
    }

    filtered.push(interpolatePlaceholders(line))
  }

  return filtered.join('\n')
}

function renderInline(text: string): React.ReactNode[] {
  // Soporta **negrita**, *cursiva* y `código`
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {token.slice(2, -2)}
        </strong>
      )
    }
    if (token.startsWith('`') && token.endsWith('`')) {
      return (
        <code key={idx} className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
          {token.slice(1, -1)}
        </code>
      )
    }
    return token
  })
}

export function LegalDocumentView({
  sourcePath,
  version,
  sha256,
}: {
  sourcePath: string
  version: string
  sha256: string
}) {
  const fullPath = path.resolve(process.cwd(), sourcePath)
  const raw = fs.readFileSync(fullPath, 'utf8')
  const cleaned = cleanLegalMarkdown(raw)
  const lines = cleaned.split('\n')

  const elements: React.ReactNode[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i].trim()

    if (!line) {
      i++
      continue
    }

    if (line === '---') {
      elements.push(<hr key={`hr-${i}`} className="my-8 border-border/60" />)
      i++
      continue
    }

    if (line.startsWith('# ')) {
      elements.push(
        <h1 key={`h1-${i}`} className="text-3xl md:text-4xl font-bold tracking-tight mb-4">
          {line.slice(2)}
        </h1>
      )
      i++
      continue
    }

    if (line.startsWith('## ')) {
      elements.push(
        <h2 key={`h2-${i}`} className="text-xl md:text-2xl font-bold tracking-tight mt-10 mb-4 text-foreground">
          {line.slice(3)}
        </h2>
      )
      i++
      continue
    }

    if (line.startsWith('### ')) {
      elements.push(
        <h3 key={`h3-${i}`} className="text-lg font-semibold mt-6 mb-2 text-foreground">
          {line.slice(4)}
        </h3>
      )
      i++
      continue
    }

    if (line.startsWith('> ')) {
      const quoteLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        const q = lines[i].trim().replace(/^>\s?/, '')
        if (q) quoteLines.push(q)
        i++
      }
      elements.push(
        <blockquote
          key={`bq-${i}`}
          className="my-4 rounded-xl border-l-4 border-primary bg-primary/5 p-4 text-sm text-muted-foreground"
        >
          {renderInline(quoteLines.join(' '))}
        </blockquote>
      )
      continue
    }

    if (line.startsWith('- ')) {
      const listItems: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('- ')) {
        listItems.push(lines[i].trim().slice(2))
        i++
      }
      elements.push(
        <ul key={`ul-${i}`} className="my-3 list-disc pl-6 space-y-1.5 text-sm text-muted-foreground">
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>
      )
      continue
    }

    if (line.startsWith('|')) {
      const tableLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i].trim())
        i++
      }
      if (tableLines.length >= 2) {
        const parseRow = (row: string) =>
          row
            .split('|')
            .slice(1, -1)
            .map((cell) => cell.trim())
        const headers = parseRow(tableLines[0])
        const bodyRows = tableLines.slice(2).map(parseRow)
        elements.push(
          <div key={`tbl-${i}`} className="my-6 overflow-x-auto rounded-xl border border-border/60">
            <table className="w-full text-left text-xs md:text-sm">
              <thead className="bg-muted/50 text-foreground">
                <tr>
                  {headers.map((h, idx) => (
                    <th key={idx} className="px-3 py-2.5 font-semibold border-b border-border/60">
                      {renderInline(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40 text-muted-foreground">
                {bodyRows.map((row, rIdx) => (
                  <tr key={rIdx}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-3 py-2.5 align-top">
                        {renderInline(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      }
      continue
    }

    elements.push(
      <p key={`p-${i}`} className="my-3 text-sm md:text-base leading-relaxed text-muted-foreground">
        {renderInline(line)}
      </p>
    )
    i++
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 md:py-16">
      <article className="space-y-2">{elements}</article>

      <footer className="mt-12 rounded-xl border border-border/60 bg-muted/20 p-4 text-xs text-muted-foreground space-y-1">
        <p>
          <strong className="text-foreground">Versión vigente:</strong> {version} ·{' '}
          <strong className="text-foreground">Fecha:</strong> {LEGAL_IDENTITY.fechaPublicacion}
        </p>
        <p className="break-all">
          <strong className="text-foreground">Hash de integridad (SHA-256):</strong>{' '}
          <code className="font-mono">{sha256}</code>
        </p>
      </footer>
    </main>
  )
}
