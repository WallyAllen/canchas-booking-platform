"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Loader2 } from "lucide-react"
import { useUser } from "@/hooks/useUser"
import { CONSENT_CHECKBOX_TEXT } from "@/lib/legal/documents"
import { acceptIntlTransferConsent } from "@/app/actions/consent"

/** Mismo criterio que `resolveSafeNext` en /callback: solo rutas propias. */
function safeInternalPath(raw: string): string {
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/"
  return raw
}

export function IntlTransferConsentForm({ redirectTo }: { redirectTo: string }) {
  const [accepted, setAccepted] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const { signOut } = useUser()
  const router = useRouter()

  const handleAccept = () => {
    if (!accepted) return
    setErrorMsg(null)
    startTransition(async () => {
      const result = await acceptIntlTransferConsent()
      if (result.ok) {
        router.push(safeInternalPath(redirectTo))
        router.refresh()
      } else {
        setErrorMsg("No pudimos registrar tu aceptación. Probá de nuevo.")
      }
    })
  }

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="rounded-md border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-400" aria-live="polite">
          {errorMsg}
        </div>
      )}

      <label className="flex items-start gap-2.5 rounded-md border border-border/50 p-3 text-sm cursor-pointer">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 shrink-0 accent-primary cursor-pointer"
          checked={accepted}
          onChange={(e) => setAccepted(e.target.checked)}
          disabled={isPending}
        />
        <span>{CONSENT_CHECKBOX_TEXT.transferenciaInternacional}</span>
      </label>

      <div className="flex flex-col gap-2">
        <Button onClick={handleAccept} disabled={!accepted || isPending} className="w-full h-11">
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Aceptar y continuar"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="w-full h-11 text-muted-foreground"
          disabled={isPending}
          onClick={() => signOut()}
        >
          Cerrar sesión
        </Button>
      </div>
    </div>
  )
}
