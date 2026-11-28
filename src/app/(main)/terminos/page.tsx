import type { Metadata } from "next"
import { LEGAL_DOCUMENTS } from "@/lib/legal/documents"
import { LegalDocumentView } from "@/lib/legal/render-markdown"

// Lee legal/*.md del disco (no versionado): se renderiza por request, no en el build.
export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Términos y Condiciones | El Potrero",
}

export default function TerminosPage() {
  const doc = LEGAL_DOCUMENTS.terminos
  return (
    <LegalDocumentView
      sourcePath={doc.sourcePath}
      version={doc.version}
      sha256={doc.sha256}
    />
  )
}
