import type { Metadata } from "next"
import { LEGAL_DOCUMENTS } from "@/lib/legal/documents"
import { LegalDocumentView } from "@/lib/legal/render-markdown"

// Lee legal/*.md del disco (no versionado): se renderiza por request, no en el build.
export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Acuerdo Comercial para Complejos | El Potrero",
}

export default function AcuerdoComplejosPage() {
  const doc = LEGAL_DOCUMENTS.acuerdoComplejo
  return (
    <LegalDocumentView
      sourcePath={doc.sourcePath}
      version={doc.version}
      sha256={doc.sha256}
    />
  )
}
