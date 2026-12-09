'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function replyToVenueReview(
  reviewId: string,
  responseText: string
): Promise<{ success?: boolean; error?: string }> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'No autenticado.' }
  }

  const trimmed = responseText.trim()
  if (trimmed.length > 1000) {
    return { error: 'La respuesta no puede superar los 1000 caracteres.' }
  }

  const { error } = await supabase.rpc('reply_to_venue_review', {
    p_review_id: reviewId,
    p_response: trimmed,
  })

  if (error) {
    console.error('[replyToVenueReview] RPC error:', error.message)
    return {
      error: 'No se pudo guardar la respuesta. Verificá que la reseña pertenezca a tu complejo.',
    }
  }

  revalidatePath('/dashboard', 'layout')
  return { success: true }
}
