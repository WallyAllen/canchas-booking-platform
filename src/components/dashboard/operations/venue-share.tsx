'use client'

import { useEffect, useRef, useState } from 'react'
import { generateQrMatrix } from '@/lib/utils/qrcode'
import { Button, buttonVariants } from '@/components/ui/button'

export function VenueShare({ venue, siteUrl }: { venue: string; siteUrl?: string }) {
  const [url, setUrl] = useState('')
  const [image, setImage] = useState('')
  const [message, setMessage] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const address = new URL(`/venue/${venue}`, window.location.origin)
    if (siteUrl) {
      try {
        const site = new URL(siteUrl)
        if (site.protocol === 'https:' || site.protocol === 'http:') {
          address.protocol = site.protocol
          address.hostname = site.hostname
          address.port = site.port
        }
      } catch {
        // A preview can still share its own URL when no public origin is configured.
      }
    }
    setUrl(address.href)
    try {
      const matrix = generateQrMatrix(address.href)
      const surface = canvas.current
      const context = surface?.getContext('2d')
      if (!surface || !context) return
      const scale = 8
      surface.width = surface.height = (matrix.length + 8) * scale
      context.fillStyle = '#fff'
      context.fillRect(0, 0, surface.width, surface.height)
      context.fillStyle = '#000'
      matrix.forEach((row, y) => row.forEach((dark, x) => {
        if (dark) context.fillRect((x + 4) * scale, (y + 4) * scale, scale, scale)
      }))
      setImage(surface.toDataURL('image/png'))
    } catch {
      setMessage('No se pudo generar el QR. Podés compartir el enlace.')
    }
  }, [siteUrl, venue])

  return (
    <div className="space-y-3">
      {url && <a className="break-all text-sm underline" href={url}>{url}</a>}
      <canvas ref={canvas} hidden={!image} className="max-w-full sm:max-w-52" role="img" aria-label="QR de la página de reservas" />
      <div className="flex flex-wrap gap-2">
        {url && <Button type="button" variant="outline" size="sm" onClick={async () => {
          try {
            await navigator.clipboard.writeText(url)
            setMessage('Enlace copiado.')
          } catch {
            setMessage('Seleccioná el enlace para copiarlo.')
          }
        }}>Copiar enlace</Button>}
        {image && <a className={buttonVariants({ variant: 'outline', size: 'sm' })} href={image} download="reservas-el-potrero.png">
          Descargar QR
        </a>}
      </div>
      <p role="status" className="text-sm">{message}</p>
    </div>
  )
}
