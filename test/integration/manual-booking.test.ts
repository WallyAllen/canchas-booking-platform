import { describe, it, expect, vi, beforeEach } from 'vitest'

/**
 * B3: la reserva manual guardaba `end_time: '23:59:00'` fijo. Ahora el fin es
 * inicio + `slot_duration_minutes` de la cancha, y un turno que pasa de
 * medianoche se rechaza en vez de guardarse con un fin anterior al inicio.
 */

const state = vi.hoisted(() => ({
  court: { venue_id: 'venue-1', slot_duration_minutes: 60, venues: { owner_id: 'owner-1' } } as unknown,
  inserted: [] as Record<string, unknown>[],
  insertError: null as { code?: string; message: string } | null,
}))

vi.mock('next/cache', () => ({ revalidatePath: () => {} }))

vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'owner-1' } } }) },
    rpc: async () => ({ data: [], error: null }),
    from: (tabla: string) => {
      if (tabla === 'courts') {
        const q = { select: () => q, eq: () => q, single: async () => ({ data: state.court, error: null }) }
        return q
      }
      return {
        insert: async (row: Record<string, unknown>) => {
          state.inserted.push(row)
          return { error: state.insertError }
        },
      }
    },
  }),
}))

import { createManualBooking } from '@/app/dashboard/schedule/actions'

function form(fields: Record<string, string>) {
  const fd = new FormData()
  for (const [k, v] of Object.entries({ court_id: 'court-1', date: '2026-11-27', price: '20000', ...fields })) {
    fd.set(k, v)
  }
  return fd
}

describe('createManualBooking', () => {
  beforeEach(() => {
    state.court = { venue_id: 'venue-1', slot_duration_minutes: 60, venues: { owner_id: 'owner-1' } }
    state.inserted = []
    state.insertError = null
  })

  it('guarda el fin como inicio + duración de la cancha', async () => {
    state.court = { venue_id: 'venue-1', slot_duration_minutes: 90, venues: { owner_id: 'owner-1' } }
    const result = await createManualBooking(form({ time: '20:00:00' }))
    expect(result).toEqual({ ok: true })
    expect(state.inserted[0]).toMatchObject({ start_time: '20:00:00', end_time: '21:30:00', total_price: 20000 })
  })

  it('acepta 23:00 + 60 minutos, que termina a medianoche', async () => {
    const result = await createManualBooking(form({ time: '23:00:00' }))
    expect(result).toEqual({ ok: true })
    expect(state.inserted[0]).toMatchObject({ end_time: '24:00:00' })
  })

  it('rechaza 23:00 + 90 minutos sin insertar nada', async () => {
    state.court = { venue_id: 'venue-1', slot_duration_minutes: 90, venues: { owner_id: 'owner-1' } }
    const result = await createManualBooking(form({ time: '23:00:00' }))
    expect(result).toMatchObject({ error: expect.stringMatching(/medianoche/i) })
    expect(state.inserted).toHaveLength(0)
  })

  it('rechaza una cancha de otro dueño', async () => {
    state.court = { venue_id: 'venue-2', slot_duration_minutes: 60, venues: { owner_id: 'otro' } }
    const result = await createManualBooking(form({ time: '20:00:00' }))
    expect(result).toMatchObject({ error: expect.any(String) })
    expect(state.inserted).toHaveLength(0)
  })

  it('traduce el choque con otra reserva a un mensaje claro', async () => {
    state.insertError = { code: '23505', message: 'duplicate key value violates unique constraint' }
    const result = await createManualBooking(form({ time: '20:00:00' }))
    expect(result).toMatchObject({ error: expect.stringMatching(/ya está reservado/i) })
  })
})
