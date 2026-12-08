'use client'

import { useState } from 'react'
import Link from 'next/link'
import { joinSlotWaitlist } from '@/app/actions/slot-waitlist'
import { Button } from '@/components/ui/button'

export function WaitForSlot({ court, date, time, venue, label }: {
  court: string; date: string; time: string; venue: string; label: string
}) {
  const [pending, setPending] = useState(false)
  const [requested, setRequested] = useState(false)
  const [signIn, setSignIn] = useState(false)
  const [error, setError] = useState('')

  async function request() {
    setPending(true)
    setError('')
    const data = new FormData()
    data.set('court', court)
    data.set('date', date)
    data.set('time', time)
    try {
      const result = await joinSlotWaitlist(data)
      if (result.signIn) setSignIn(true)
      else if (result.error) setError(result.error)
      else setRequested(true)
    } catch (error) {
      console.error('Solicitud de aviso', error)
      setError('No se pudo activar el aviso.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="space-y-1 rounded-md bg-muted px-3 py-2 text-sm">
      <p className="text-muted-foreground">{label}</p>
      {signIn ? <Link className="inline-block py-1 text-primary underline"
        href={`/login?next=${encodeURIComponent(`/venue/${venue}?date=${date}#availability-grid`)}`}>Ingresá para activar el aviso</Link>
        : requested ? <p role="status">Aviso activado</p>
          : <Button type="button" size="sm" variant="outline" onClick={request} disabled={pending}
              aria-label={`Avisarme si se libera el turno de ${label}`}>
              {pending ? 'Guardando…' : 'Avisarme'}
            </Button>}
      {error && <p role="alert" className="max-w-44 text-destructive">{error}</p>}
    </div>
  )
}
