self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.mode !== 'navigate' || request.method !== 'GET') return
  event.respondWith(fetch(request).catch(() => new Response(
    '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>Mostrador sin conexión</title><main><h1>Sin conexión</h1><p>Conectate a internet para consultar turnos y registrar operaciones.</p>' +
    '<a href="/dashboard/mostrador">Volver a intentar</a></main></html>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
  )))
})

self.addEventListener('push', (event) => {
  if (!event.data) return
  const { body, tag, venueId } = event.data.json()
  const path = typeof venueId === 'string' && /^[0-9a-f-]{36}$/i.test(venueId)
    ? `/dashboard/complejos/${venueId}/mostrador` : '/dashboard/mostrador'
  event.waitUntil(self.registration.showNotification('El Potrero', { body, tag, data: { path }, icon: '/front-desk-192.png' }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil((async () => {
    const path = event.notification.data?.path
    const target = typeof path === 'string' && /^\/dashboard\/complejos\/[0-9a-f-]{36}\/mostrador$/i.test(path)
      ? path : '/dashboard/mostrador'
    const url = new URL(target, self.location.origin).href
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const desk = windows.find((client) => new URL(client.url).pathname === target)
    if (desk) {
      await desk.focus()
      return
    }
    await self.clients.openWindow(url)
  })())
})
