'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export function SlotAlertsRefresh({ userId }: { userId: string }) {
  const router = useRouter()
  const [message, setMessage] = useState('')
  useEffect(() => {
    const db = createClient()
    const channel = db.channel('my-slot-alerts').on('postgres_changes', {
      event: 'UPDATE', schema: 'public', table: 'slot_waitlist', filter: `user_id=eq.${userId}`,
    }, ({ new: row }) => {
      if (!row.notified_at) return
      setMessage('Se liberó un turno que estabas esperando.')
      router.refresh()
    }).subscribe((status) => { if (status === 'SUBSCRIBED') router.refresh() })
    return () => { void db.removeChannel(channel) }
  }, [router, userId])
  return <p className="text-sm text-primary" role="status">{message}</p>
}
