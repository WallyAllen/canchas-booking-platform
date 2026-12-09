'use client'

import { useRef } from 'react'
import Link from 'next/link'
import { writeCash } from '@/app/dashboard/caja/actions'
import { updateFrontDesk } from '@/app/dashboard/mostrador/actions'
import { CASH_METHOD_KEYS, CASH_METHODS } from '@/lib/booking/cashMethods'
import { complexHref } from '@/lib/dashboard/venue-paths'
import { formatPrice } from '@/lib/utils/currency'
import { ScheduleForm } from '@/components/dashboard/schedule/schedule-form'
import type { AgendaSlot } from './front-desk-grid'
import { OPERATION_FIELD } from './operation-filters'

export function FrontDeskSlotActions({ slot, label, venue, day, today, isOwner, onSaved }: {
  slot: AgendaSlot
  label?: string | null
  venue: string
  day: string
  today: string
  isOwner: boolean
  onSaved: (message: string) => void
}) {
  const cashRequest = useRef<string>()

  if (slot.kind === 'free') {
    return (
      <ScheduleForm label="Guardar turno" action={async data => {
        data.set('operation', 'book')
        data.set('venue', venue)
        data.set('day', day)
        data.set('slot', `${slot.court_id}|${slot.starts_at?.slice(11, 19)}`)
        const result = await updateFrontDesk(data)
        if (!result.error) onSaved('Turno asignado.')
        return result
      }}>
        <label className="grid gap-1 text-sm">Nombre del cliente
          <input className={OPERATION_FIELD} name="customer" maxLength={100} autoComplete="off" required />
        </label>
        <label className="grid gap-1 text-sm">Precio del turno (ARS)
          <input className={OPERATION_FIELD} name="price" type="number" min="0" max="99999999.99" step="0.01" required />
        </label>
      </ScheduleForm>
    )
  }

  const balance = slot.balance
  const calendar = `${complexHref(venue, 'schedule')}?view=day&date=${day}`
  return (
    <div className="space-y-4">
      {label && <p className="font-medium">{label}</p>}
      {balance !== null && <p>{balance > 0 ? `Saldo pendiente: ${formatPrice(balance)}` : 'Sin saldo pendiente'}</p>}
      {slot.can_collect && balance !== null && (
        <ScheduleForm label="Registrar cobro" action={async data => {
          cashRequest.current ??= crypto.randomUUID()
          data.set('request', cashRequest.current)
          data.set('venue', venue)
          data.set('kind', 'balance')
          data.set('day', today)
          data.set('occurrence', day)
          if (slot.booking_id) data.set('booking', slot.booking_id)
          if (slot.fixed_turn_id) data.set('fixed', slot.fixed_turn_id)
          const result = await writeCash(data)
          if (!result.error) onSaved('Cobro registrado.')
          return result
        }}>
          <label className="grid gap-1 text-sm">Medio de pago
            <select className={OPERATION_FIELD} name="method" defaultValue="" required>
              <option value="">Elegí un medio</option>
              {CASH_METHOD_KEYS.map(key => <option key={key} value={key}>{CASH_METHODS[key]}</option>)}
            </select>
          </label>
        </ScheduleForm>
      )}
      {slot.can_cancel && slot.booking_id && <details className="space-y-2 border-t pt-2">
        <summary className="cursor-pointer py-2 font-medium text-destructive">Cancelar turno</summary>
        <ScheduleForm label="Confirmar cancelación" action={async data => {
          data.set('operation', 'cancel')
          data.set('venue', venue)
          data.set('booking', slot.booking_id ?? '')
          const result = await updateFrontDesk(data)
          if (!result.error) onSaved('Turno cancelado. El horario volvió a estar libre.')
          return result
        }}>
          <p>El horario volverá a quedar disponible.</p>
        </ScheduleForm>
      </details>}
      {isOwner && (slot.kind === 'online' || (slot.kind === 'manual' && !slot.can_cancel)) && (
        <Link href={complexHref(venue, 'bookings')} className="block py-1 text-primary underline">Ir a Reservas</Link>
      )}
      {isOwner && (slot.kind === 'fixed' || slot.kind === 'blocked') && (
        <Link href={calendar} className="block py-1 text-primary underline">Gestionar en Calendario</Link>
      )}
    </div>
  )
}
