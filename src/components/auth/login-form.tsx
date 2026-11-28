"use client"

import Link from 'next/link'
import { useEffect, useState, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useUser } from "@/hooks/useUser"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Loader2, AlertCircle } from "lucide-react"
import { CONSENT_CHECKBOX_TEXT } from "@/lib/legal/documents"
import { AAIP_RES_14_2018_LEGEND, ART_6_LEY_25326_NOTICE } from "@/lib/legal/identity"
import { PENDING_CONSENT_COOKIE, serializePendingConsent } from "@/lib/legal/pending-consent"

// Se escribe justo antes de disparar el OAuth: el proveedor externo redirige
// de vuelta a /callback en una navegación nueva, así que no hay otra forma de
// llevar el estado de las casillas hasta el servidor. Vive 10 minutos, lo que
// alcanza de sobra para el ida y vuelta con Google o Facebook.
function setPendingConsentCookie(terms: boolean, intlTransfer: boolean, ageDeclaration: boolean) {
  const value = serializePendingConsent({ terms, intlTransfer, ageDeclaration })
  const secure = window.location.protocol === "https:" ? "; Secure" : ""
  document.cookie = `${PENDING_CONSENT_COOKIE}=${value}; path=/; max-age=600; SameSite=Lax${secure}`
}

function LoginForm() {
  const { user, isLoading, signInWithGoogle, signInWithFacebook, signInWithPassword } = useUser()
  const router = useRouter()
  const searchParams = useSearchParams()

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false)
  const [isFacebookLoading, setIsFacebookLoading] = useState(false)
  const [devEmail, setDevEmail] = useState("")
  const [devPassword, setDevPassword] = useState("")
  const [isDevLoading, setIsDevLoading] = useState(false)
  // Ninguna preseleccionada: es un acto propio del usuario, no un default.
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [acceptedIntlTransfer, setAcceptedIntlTransfer] = useState(false)
  const [declaredAge, setDeclaredAge] = useState(false)
  const canContinue = acceptedTerms && acceptedIntlTransfer && declaredAge
  const nextUrl = searchParams.get("next") || "/"
  const errorParam = searchParams.get("error")

  useEffect(() => {
    if (errorParam) {
      setErrorMsg("No se pudo iniciar sesión. Por favor, intentá nuevamente.")
    }
  }, [errorParam])

  useEffect(() => {
    if (!isLoading && user) {
      router.push(nextUrl)
    }
  }, [user, isLoading, router, nextUrl])

  const handleGoogleLogin = async () => {
    if (!canContinue) return
    setPendingConsentCookie(acceptedTerms, acceptedIntlTransfer, declaredAge)
    setIsGoogleLoading(true)
    try {
      await signInWithGoogle(nextUrl)
    } catch {
      setErrorMsg("Ocurrió un error al intentar iniciar sesión con Google.")
      setIsGoogleLoading(false)
    }
  }

  const handleFacebookLogin = async () => {
    if (!canContinue) return
    setPendingConsentCookie(acceptedTerms, acceptedIntlTransfer, declaredAge)
    setIsFacebookLoading(true)
    try {
      await signInWithFacebook(nextUrl)
    } catch {
      setErrorMsg("Ocurrió un error al intentar iniciar sesión con Facebook.")
      setIsFacebookLoading(false)
    }
  }

  /**
   * Login por password: solo entra a cuentas que ya existen (no hay alta por
   * este camino), así que no necesita las casillas de consentimiento — esas
   * rigen el alta, y acá no hay alta. Sin esto, no había forma de probar la
   * UI logueado sin depender de una app de OAuth real registrada.
   */
  const handleDevPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsDevLoading(true)
    setErrorMsg(null)
    try {
      await signInWithPassword(devEmail, devPassword)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo iniciar sesión.")
      setIsDevLoading(false)
    }
  }

  if (isLoading || user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4 relative overflow-hidden">
      {/* Background accents */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 rounded-full blur-3xl pointer-events-none" />

      <Card className="w-full max-w-md relative z-10 border-border bg-card/50 backdrop-blur-xs">
        <CardHeader className="space-y-4 text-center">
          <div className="flex justify-center">
            <span className="text-4xl">⚽</span>
          </div>
          <div>
            <CardTitle className="text-3xl font-bold tracking-tight">El Potrero</CardTitle>
            <CardDescription className="mt-2 text-base">
              Iniciá sesión para reservar tu cancha
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {errorMsg && (
            <div className="flex flex-col gap-1 p-3 bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 rounded-md" aria-live="polite">
              <div className="flex items-center gap-2 font-medium">
                <AlertCircle className="h-4 w-4" />
                Error
              </div>
              <div className="text-sm opacity-90">{errorMsg}</div>
            </div>
          )}
          <div className="space-y-3 rounded-md border border-border/50 p-3">
            <label className="flex items-start gap-2.5 text-xs text-muted-foreground cursor-pointer">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 shrink-0 accent-primary cursor-pointer"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
              />
              <span>
                Acepto los{" "}
                <Link href="/terminos" target="_blank" className="underline hover:text-foreground transition-colors">Términos y Condiciones</Link>
                {" "}y la{" "}
                <Link href="/privacidad" target="_blank" className="underline hover:text-foreground transition-colors">Política de Privacidad</Link>
                {" "}de El Potrero.
              </span>
            </label>
            <label className="flex items-start gap-2.5 text-xs text-muted-foreground cursor-pointer">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 shrink-0 accent-primary cursor-pointer"
                checked={acceptedIntlTransfer}
                onChange={(e) => setAcceptedIntlTransfer(e.target.checked)}
              />
              <span>{CONSENT_CHECKBOX_TEXT.transferenciaInternacional}</span>
            </label>
            <label className="flex items-start gap-2.5 text-xs text-muted-foreground cursor-pointer">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 shrink-0 accent-primary cursor-pointer"
                checked={declaredAge}
                onChange={(e) => setDeclaredAge(e.target.checked)}
              />
              <span>{CONSENT_CHECKBOX_TEXT.mayoriaDeEdad}</span>
            </label>
            <div className="border-t border-border/40 pt-2.5 space-y-1.5 text-[11px] leading-snug text-muted-foreground/80">
              <p>{ART_6_LEY_25326_NOTICE}</p>
              <p>{AAIP_RES_14_2018_LEGEND}</p>
            </div>
          </div>

          <Button
            variant="outline"
            className="w-full h-12 text-base font-normal flex items-center justify-center gap-3"
            onClick={handleGoogleLogin}
            disabled={isGoogleLoading || isFacebookLoading || !canContinue}
          >
            {isGoogleLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
            )}
            Continuar con Google
          </Button>

          <Button
            variant="outline"
            className="w-full h-12 text-base font-normal flex items-center justify-center gap-3 bg-[#1877F2] text-white hover:bg-[#1877F2]/90 hover:text-white border-transparent"
            onClick={handleFacebookLogin}
            disabled={isGoogleLoading || isFacebookLoading || !canContinue}
          >
            {isFacebookLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.469h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.469h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
              </svg>
            )}
            Continuar con Facebook
          </Button>

          {process.env.NODE_ENV !== "production" && (
            <div className="space-y-2 rounded-md border border-dashed border-amber-500/40 bg-amber-500/5 p-3">
              <p className="text-xs font-medium text-amber-600 dark:text-amber-500">
                Solo desarrollo — login por email/contraseña para cuentas existentes (seed.sql)
              </p>
              <form onSubmit={handleDevPasswordLogin} className="space-y-2">
                <input
                  type="email"
                  required
                  placeholder="email@ejemplo.com"
                  value={devEmail}
                  onChange={(e) => setDevEmail(e.target.value)}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                />
                <input
                  type="password"
                  required
                  placeholder="Contraseña"
                  value={devPassword}
                  onChange={(e) => setDevPassword(e.target.value)}
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                />
                <Button type="submit" variant="outline" size="sm" className="w-full" disabled={isDevLoading}>
                  {isDevLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Entrar (dev)"}
                </Button>
              </form>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export function LoginPageClient() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}>
      <LoginForm />
    </Suspense>
  )
}
