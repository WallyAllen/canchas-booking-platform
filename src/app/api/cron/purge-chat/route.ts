import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'

const RETENTION_DAYS = 365
const BATCH_SIZE = 500

/**
 * 3.6 — purga de chat a 12 meses, con sus imágenes.
 *
 * No puede ser un job de `pg_cron` como `cleanup_notification_outbox` (042):
 * borrar las imágenes exige llamar a la Storage API, y pg_cron solo puede
 * ejecutar SQL dentro de la propia base. Por eso esto es una ruta HTTP
 * agendada en `vercel.json`, igual que `/api/cron/reminders` y
 * `/api/cron/notifications`.
 *
 * Orden: primero se borran los objetos de Storage y recién si eso funciona
 * se borran las filas de `messages`. Al revés se puede perder la referencia
 * al path y dejar la imagen huérfana en el bucket para siempre.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      console.error('CRON_SECRET no está configurada — se rechaza la purga de chat.')
      return NextResponse.json({ error: 'Cron no configurado' }, { status: 500 })
    }
  } else if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const supabase = createAdminClient()
  const cutoff = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString()

  let borrados = 0
  let imagenesBorradas = 0

  // De a tandas: en una purga inicial puede haber mucho más de lo que
  // conviene traer o borrar de una sola pasada.
  for (;;) {
    const { data: lote, error: selectError } = await supabase
      .from('messages')
      .select('id, image_url')
      .lt('created_at', cutoff)
      .limit(BATCH_SIZE)

    if (selectError) {
      console.error('[cron/purge-chat] no se pudo leer el lote:', selectError)
      return NextResponse.json({ error: 'Error leyendo mensajes', borrados, imagenesBorradas }, { status: 500 })
    }

    if (!lote || lote.length === 0) break

    const paths = lote.map((m) => m.image_url).filter((p): p is string => !!p)
    if (paths.length > 0) {
      const { error: removeError } = await supabase.storage.from('chat-images').remove(paths)
      if (removeError) {
        console.error('[cron/purge-chat] no se pudieron borrar imágenes de storage:', removeError)
        return NextResponse.json({ error: 'Error borrando imágenes', borrados, imagenesBorradas }, { status: 500 })
      }
      imagenesBorradas += paths.length
    }

    const ids = lote.map((m) => m.id)
    const { error: deleteError } = await supabase.from('messages').delete().in('id', ids)
    if (deleteError) {
      console.error('[cron/purge-chat] no se pudo borrar el lote:', deleteError)
      return NextResponse.json({ error: 'Error borrando mensajes', borrados, imagenesBorradas }, { status: 500 })
    }
    borrados += ids.length

    if (lote.length < BATCH_SIZE) break
  }

  return NextResponse.json({ borrados, imagenesBorradas })
}
