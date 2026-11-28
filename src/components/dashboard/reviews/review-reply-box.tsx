'use client'

import { useState, useTransition } from 'react'
import { MessageCircle, Loader2, CornerDownRight, Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { replyToVenueReview } from '@/app/dashboard/reviews/actions'

interface ReviewReplyBoxProps {
  reviewId: string
  initialResponse: string | null
}

export function ReviewReplyBox({ reviewId, initialResponse }: ReviewReplyBoxProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [responseText, setResponseText] = useState(initialResponse ?? '')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const result = await replyToVenueReview(reviewId, responseText)
      if (result.error) {
        setError(result.error)
      } else {
        setIsEditing(false)
      }
    })
  }

  return (
    <div className="pt-4 border-t border-border/50 space-y-3">
      {initialResponse && !isEditing && (
        <div className="rounded-lg bg-muted/40 border border-border/60 p-3.5 text-sm space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
              <CornerDownRight className="h-3.5 w-3.5" aria-hidden="true" />
              Respuesta de tu complejo
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => {
                setResponseText(initialResponse)
                setIsEditing(true)
              }}
            >
              <Pencil className="h-3 w-3 mr-1" aria-hidden="true" />
              Editar
            </Button>
          </div>
          <p className="text-foreground/90 whitespace-pre-line">{initialResponse}</p>
        </div>
      )}

      {isEditing ? (
        <form onSubmit={handleSave} className="space-y-2.5">
          <label htmlFor={`reply-${reviewId}`} className="sr-only">
            Respuesta pública a la reseña
          </label>
          <Textarea
            id={`reply-${reviewId}`}
            value={responseText}
            onChange={(e) => setResponseText(e.target.value)}
            placeholder="Escribí una respuesta pública cordial para el jugador..."
            rows={3}
            maxLength={1000}
            disabled={isPending}
          />
          {error && (
            <p className="text-xs text-destructive" role="alert">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isPending}
              onClick={() => {
                setIsEditing(false)
                setResponseText(initialResponse ?? '')
                setError(null)
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={isPending}>
              {isPending && <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />}
              Publicar respuesta
            </Button>
          </div>
        </form>
      ) : (
        !initialResponse && (
          <div className="flex justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsEditing(true)}
            >
              <MessageCircle className="h-4 w-4 mr-2" aria-hidden="true" />
              Responder
            </Button>
          </div>
        )
      )}
    </div>
  )
}
