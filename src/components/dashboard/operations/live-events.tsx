'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { TZ } from '@/lib/utils/dates'
import { Button } from '@/components/ui/button'
import type { DashboardSection } from '@/lib/dashboard/venue-paths'
import type { Database } from '@/types/database'

type VenueEvent = Database['public']['Tables']['venue_live_events']['Row']
const labels: Record<string, string> = {
  booking: 'Nueva reserva confirmada',
  transfer: 'Transferencia para verificar',
  message: 'Nuevo mensaje de un jugador',
}

const reservationSections: readonly DashboardSection[] = ['', 'bookings', 'schedule', 'mostrador', 'caja', 'clientes', 'estadisticas']

export function LiveEvents({ venues, section }: { venues: { id: string; name: string }[]; section: DashboardSection }) {
  const router = useRouter()
  const [events, setEvents] = useState<VenueEvent[]>([])
  const [connection, setConnection] = useState('Conectando…')
  const [message, setMessage] = useState('')
  const [permissions, setPermissions] = useState('')
  const [alertsEnabled, setAlertsEnabled] = useState(false)
  const audio = useRef<AudioContext>()
  const notifications = useRef(false)
  const enabled = useRef(false)
  const received = useRef(new Set<string>())
  const currentSection = useRef(section)
  const venueKey = venues.map((v) => v.id).join(',')

  useEffect(() => { currentSection.current = section }, [section])

  useEffect(() => {
    const db = createClient()
    const ids = venueKey.split(',')
    let active = true
    const remember = (rows: VenueEvent[]) => {
      if (!active) return
      setEvents((old) => Array.from(new Map([...old, ...rows].map((row) => [row.id, row])).values())
        .sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 8))
    }
    const channel = db.channel('venue-operation-alerts').on('postgres_changes', {
      event: 'INSERT', schema: 'public', table: 'venue_live_events',
    }, ({ new: row }) => {
      const event = row as VenueEvent
      if (!active || !ids.includes(event.venue_id) || received.current.has(event.id)) return
      if (received.current.size >= 256) received.current.clear()
      received.current.add(event.id)
      remember([event])
      const title = labels[event.kind]
      if (!title) return
      setMessage(title)
      if (enabled.current && audio.current?.state === 'running') {
        const tone = audio.current.createOscillator()
        const volume = audio.current.createGain()
        tone.frequency.value = 660
        volume.gain.value = 0.12
        tone.connect(volume).connect(audio.current.destination)
        tone.start()
        tone.stop(audio.current.currentTime + 0.18)
      }
      if (notifications.current && document.hidden && Notification.permission === 'granted') {
        try {
          new Notification(title, { tag: event.id })
        } catch (error) {
          console.error('Aviso de escritorio', error)
        }
      }
      const refresh = event.kind === 'message' ? currentSection.current === 'inbox'
        : reservationSections.includes(currentSection.current)
      if (refresh) router.refresh()
    }).subscribe(async (status) => {
      if (!active) return
      setConnection(status === 'SUBSCRIBED' ? 'En vivo' : 'Reconectando…')
      if (status !== 'SUBSCRIBED') return
      const { data, error } = await db.from('venue_live_events').select('*')
        .in('venue_id', ids).order('created_at', { ascending: false }).limit(8)
      if (error) {
        console.error('Historial de avisos', error.code)
        if (active) setConnection('No se pudo cargar el historial')
      } else {
        remember(data ?? [])
      }
    })
    return () => {
      active = false
      void db.removeChannel(channel)
    }
  }, [router, venueKey])

  useEffect(() => () => { if (audio.current) void audio.current.close().catch(console.error) }, [])

  async function toggleAlerts() {
    if (enabled.current) {
      enabled.current = false
      setAlertsEnabled(false)
      notifications.current = false
      setPermissions('Sonido y avisos pausados')
      return
    }
    let sound = false
    if (typeof AudioContext !== 'undefined') {
      try {
        audio.current ??= new AudioContext()
        await audio.current.resume()
        sound = audio.current.state === 'running'
      } catch (error) {
        console.error('Sonido de avisos', error)
      }
    }
    if (typeof Notification !== 'undefined') {
      try {
        notifications.current = await Notification.requestPermission() === 'granted'
      } catch (error) {
        console.error('Permiso de avisos', error)
      }
    }
    enabled.current = sound || notifications.current
    setAlertsEnabled(enabled.current)
    const activated = [sound && 'Sonido', notifications.current && 'avisos de escritorio'].filter(Boolean).join(' y ')
    setPermissions(activated ? `${activated} activados` : 'El navegador no habilitó sonido ni avisos de escritorio')
  }

  return (
    <section className="mb-5 space-y-2 rounded-xl border bg-card px-4 py-3 text-sm" aria-label="Avisos en vivo">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium">Avisos · <span className="font-normal text-muted-foreground">{connection}</span></p>
        <Button type="button" size="sm" variant="outline" onClick={toggleAlerts}>
          {alertsEnabled ? 'Pausar sonido y avisos' : 'Activar sonido y avisos'}
        </Button>
      </div>
      <p role="status">{[permissions, message].filter(Boolean).join(' · ')}</p>
      <details>
        <summary className="cursor-pointer py-1">Avisos recientes</summary>
        {!events.length && <p className="text-muted-foreground">Sin avisos recientes.</p>}
        <ul className="space-y-1">
          {events.map((e) => (
            <li key={e.id}>{labels[e.kind]} · {venues.find((v) => v.id === e.venue_id)?.name} ·{' '}
              <time dateTime={e.created_at}>{new Date(e.created_at).toLocaleString('es-AR', { timeZone: TZ })}</time>
            </li>
          ))}
        </ul>
      </details>
    </section>
  )
}
