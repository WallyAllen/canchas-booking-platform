'use client'

import { useEffect, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import { clockRange } from '@/lib/booking/schedule'
import { formatBookingDate, TZ } from '@/lib/utils/dates'
import { cn } from '@/lib/utils'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { Database } from '@/types/database'
import { FrontDeskSlotActions } from './front-desk-slot-actions'

export type AgendaSlot = Database['public']['Functions']['front_desk_agenda']['Returns'][number]

const status = {
  free: { label: 'Libre', tone: 'border-primary/25 bg-primary/5 text-primary hover:bg-primary/10' },
  manual: { label: 'Manual', tone: 'border-blue-500/35 bg-blue-500/10 text-blue-800 hover:bg-blue-500/15 dark:text-blue-300' },
  online: { label: 'Online', tone: 'border-blue-500/35 bg-blue-500/10 text-blue-800 hover:bg-blue-500/15 dark:text-blue-300' },
  fixed: { label: 'Fijo', tone: 'border-violet-500/35 bg-violet-500/10 text-violet-800 hover:bg-violet-500/15 dark:text-violet-300' },
  blocked: { label: 'Bloqueado', tone: 'border-border bg-muted text-foreground hover:bg-muted/80' },
  closed: { label: 'Sin horario', tone: '' },
}

const reasons: Record<string, string> = {
  lluvia: 'Lluvia', mantenimiento: 'Mantenimiento', torneo: 'Torneo', evento: 'Evento',
}

function range(slot: AgendaSlot) {
  if (!slot.starts_at || !slot.ends_at) return ''
  const end = slot.ends_at.slice(11, 16)
  return clockRange(slot.starts_at.slice(11, 16), end === '00:00' ? '24:00' : end)
}

function slotLabel(slot: AgendaSlot) {
  return slot.kind === 'blocked' ? reasons[slot.label ?? ''] : slot.label
}

export function FrontDeskGrid({ venue, day, today, slots, isOwner, onSaved }: {
  venue: string
  day: string
  today: string
  slots: AgendaSlot[]
  isOwner: boolean
  onSaved: (message: string) => void
}) {
  const [selected, setSelected] = useState<AgendaSlot | null>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)
  const grid = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const container = grid.current
    if (day !== today || !container) return
    const time = new Date().toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })
    const row = Array.from(container.querySelectorAll<HTMLElement>('[data-start-hour]'))
      .findLast(item => (item.dataset.startHour ?? '') <= time)
    const header = container.querySelector('thead')
    if (row && header) container.scrollTop = row.getBoundingClientRect().top - header.getBoundingClientRect().bottom
  }, [day, today])

  const courts = new Map(slots.map(slot => [slot.court_id, slot.court_name]))
  const rows = new Map<string, Map<string, AgendaSlot>>()
  for (const slot of slots) {
    if (!slot.starts_at) continue
    const time = slot.starts_at.slice(0, 10) < day ? '00:00:00' : slot.starts_at.slice(11, 19)
    const row = rows.get(time) ?? new Map<string, AgendaSlot>()
    row.set(slot.court_id, slot)
    rows.set(time, row)
  }

  if (!courts.size) return <p role="status">El predio todavía no tiene canchas.</p>
  if (!rows.size) return <p role="status">No hay horarios en las canchas para este día.</p>
  const hours = Array.from(rows.keys()).sort()
  const coveredUntil = new Map<string, number>()

  return (
    <>
      <div ref={grid} tabIndex={-1} role="region" aria-label="Planilla de turnos"
        className="max-h-[65vh] min-h-44 overflow-auto rounded-xl border bg-card focus-visible:outline-2 focus-visible:outline-ring">
        <table className="w-full table-fixed border-separate border-spacing-0 text-left text-sm"
          style={{ minWidth: 64 + courts.size * 136 }}>
          <caption className="sr-only">Turnos por cancha del {formatBookingDate(day)}</caption>
          <thead className="sticky top-0 z-20 bg-muted">
            <tr>
              <th scope="col" className="sticky left-0 z-10 w-16 border-b border-r bg-muted px-2 py-3">Hora</th>
              {Array.from(courts, ([id, name]) => <th key={id} scope="col"
                className="break-words border-b border-r px-3 py-3 last:border-r-0">{name}</th>)}
            </tr>
          </thead>
          <tbody>
            {hours.map((time, index) => (
              <tr key={time} data-start-hour={time.slice(0, 5)}>
                <th scope="row" className="sticky left-0 z-10 h-14 border-b border-r bg-card px-2 py-2 font-mono text-xs tabular-nums">{time.slice(0, 5)}</th>
                {Array.from(courts.keys(), id => {
                  if (index < (coveredUntil.get(id) ?? 0)) return null
                  const slot = rows.get(time)?.get(id)
                  let next = index + 1
                  if (slot?.ends_at) {
                    while (next < hours.length && `${day}T${hours[next]}` < slot.ends_at) next++
                  }
                  const span = next - index
                  coveredUntil.set(id, next)
                  return (
                    <td key={id} rowSpan={span} className="relative border-b border-r p-1.5 align-top">
                      {slot && <button type="button" aria-haspopup="dialog"
                          aria-label={`${slot.court_name}, ${range(slot)}, ${status[slot.kind].label}${slotLabel(slot) ? `, ${slotLabel(slot)}` : ''}`}
                          onClick={event => { trigger.current = event.currentTarget; setSelected(slot) }}
                          className={cn('flex min-h-11 w-full items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-left focus-visible:outline-2 focus-visible:outline-ring',
                            status[slot.kind].tone, span > 1 && 'absolute inset-1.5 w-auto items-start')}>
                          <span className="min-w-0">
                            <span className="block font-medium">{status[slot.kind].label}</span>
                            <span className="block truncate text-xs">{slotLabel(slot) ?? range(slot)}</span>
                          </span>
                          {slot.kind === 'free' && <Plus className="size-4 shrink-0" aria-hidden="true" />}
                        </button>}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Dialog open={selected !== null} onOpenChange={open => { if (!open) setSelected(null) }}>
        {selected && <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
          finalFocus={() => trigger.current?.isConnected ? trigger.current : grid.current}>
          <DialogHeader>
            <DialogTitle>{selected.kind === 'free' ? 'Asignar turno' : status[selected.kind].label}</DialogTitle>
            <DialogDescription>{selected.court_name} · {formatBookingDate(day)} · {range(selected)}</DialogDescription>
          </DialogHeader>
          <FrontDeskSlotActions slot={selected} label={slotLabel(selected)} venue={venue} day={day} today={today} isOwner={isOwner}
            onSaved={message => { setSelected(null); onSaved(message) }} />
        </DialogContent>}
      </Dialog>
    </>
  )
}
