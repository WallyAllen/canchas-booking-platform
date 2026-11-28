import type { Metadata } from "next"
import { LEGAL_DOCUMENTS } from "@/lib/legal/documents"
import { LegalDocumentView } from "@/lib/legal/render-markdown"

export const metadata: Metadata = {
  title: "Política de Privacidad | El Potrero",
}

export default function PrivacidadPage() {
  const doc = LEGAL_DOCUMENTS.privacidad
  return (
    <LegalDocumentView
      sourcePath={doc.sourcePath}
      version={doc.version}
      sha256={doc.sha256}
    />
  )
}
