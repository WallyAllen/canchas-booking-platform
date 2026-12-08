'use client'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'

export function ScheduleForm({
  action,
  label,
  children,
  resetOnSuccess = false,
}: {
  action: (data: FormData) => Promise<{ error?: string }>
  label: string
  children: ReactNode
  resetOnSuccess?: boolean
}) {
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault()
        const form = e.currentTarget
        const data = new FormData(form)
        setPending(true)
        try {
          const result = await action(data)
          if (!result.error && resetOnSuccess) form.reset()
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
