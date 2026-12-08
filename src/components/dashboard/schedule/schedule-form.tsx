'use client'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'

export function ScheduleForm({
  action,
  label,
  children,
}: {
  action: (data: FormData) => Promise<{ error?: string }>
  label: string
  children: ReactNode
}) {
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        setPending(true)
        try {
          const result = await action(data)
          setMessage(result.error ?? 'Guardado.')
        } catch (error) {
          console.error('Error al guardar la grilla', error)
          setMessage('No se pudo guardar. Volvé a intentar.')
        } finally {
          setPending(false)
        }
      }}
    >
      {children}
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {pending ? 'Guardando…' : label}
      </Button>
      <span role="status" className="ml-2 text-sm">
        {message}
      </span>
    </form>
  )
}
