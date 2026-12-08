'use client'

import { useEffect, useState } from 'react'
import { disableFrontDeskPush, enableFrontDeskPush, loadFrontDeskPush } from '@/app/dashboard/mostrador/push-actions'
import { Button } from '@/components/ui/button'

interface InstallPrompt extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function FrontDeskApp({ publicKey }: { publicKey?: string }) {
  const [install, setInstall] = useState<InstallPrompt>()
  const [standalone, setStandalone] = useState(true)
  const [registration, setRegistration] = useState<ServiceWorkerRegistration>()
  const [subscribed, setSubscribed] = useState<boolean>()
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    const rememberPrompt = (event: Event) => {
      event.preventDefault()
      setInstall(event as InstallPrompt)
    }
    const installed = () => {
      setInstall(undefined)
      setStandalone(true)
    }
    window.addEventListener('beforeinstallprompt', rememberPrompt)
    window.addEventListener('appinstalled', installed)
    setStandalone(window.matchMedia('(display-mode: standalone)').matches || ('standalone' in navigator && navigator.standalone === true))
    let active = true
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/dashboard/front-desk-sw.js')
        .then(() => navigator.serviceWorker.ready)
        .then(async (worker) => {
          if (!active || !('PushManager' in window) || !('Notification' in window)) return
          const device = await worker.pushManager.getSubscription()
          const enabled = device ? await loadFrontDeskPush(device.endpoint) : false
          if (active) {
            setRegistration(worker)
            setSubscribed(enabled)
          }
        }).catch((error) => {
          console.error('App del mostrador', error)
          if (active) setMessage('No se pudo preparar la app del mostrador.')
        })
    }
    return () => {
      active = false
      window.removeEventListener('beforeinstallprompt', rememberPrompt)
      window.removeEventListener('appinstalled', installed)
    }
  }, [])

  async function togglePush() {
    if (!registration) return
    setPending(true)
    setMessage('')
    try {
      if (subscribed) {
        const device = await registration.pushManager.getSubscription()
        if (device) {
          const result = await disableFrontDeskPush(device.endpoint)
          if (result.error) throw new Error(result.error)
          await device.unsubscribe()
        }
        setSubscribed(false)
        setMessage('Avisos desactivados en este dispositivo.')
      } else {
        if (!publicKey) return
        const permission = await Notification.requestPermission()
        if (permission !== 'granted') throw new Error('Habilitá las notificaciones desde el navegador para activar los avisos.')
        let device = await registration.pushManager.getSubscription()
        // Reissue a device subscription when another account or an old VAPID key used this browser.
        if (device) await device.unsubscribe()
        device = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey })
        const result = await enableFrontDeskPush(device.toJSON())
        if (result.error) {
          await device.unsubscribe()
          throw new Error(result.error)
        }
        setSubscribed(true)
        setMessage('Avisos activados en este dispositivo.')
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudieron cambiar los avisos.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {install && <Button variant="outline" type="button" onClick={async () => {
        try {
          await install.prompt()
        } catch {
          setMessage('Abrí el menú del navegador para instalar Mostrador.')
        } finally {
          setInstall(undefined)
        }
      }}>Instalar Mostrador</Button>}
      {!install && !standalone && <details className="text-sm">
        <summary className="cursor-pointer py-2">Cómo instalar Mostrador</summary>
        <p className="max-w-md text-muted-foreground">Usá «Instalar aplicación» desde el menú del navegador. En iPhone, abrí Safari y elegí Compartir y Agregar a inicio.</p>
      </details>}
      {registration && (publicKey || subscribed) && <Button variant="outline" type="button" disabled={pending} onClick={togglePush}>
        {subscribed ? 'Desactivar avisos en este dispositivo' : 'Activar avisos en este dispositivo'}
      </Button>}
      <span role="status" className="text-sm">{message}</span>
    </div>
  )
}
