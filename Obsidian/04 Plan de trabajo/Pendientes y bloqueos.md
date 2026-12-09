---
title: Pendientes y bloqueos
tags: [elpotrero, plan, pendientes]
tipo: pendientes
actualizado: 2026-11-27
---

# Pendientes y bloqueos

## Portón

Los **ocho bloqueantes** de [[PLAN-LANZAMIENTO#PORTÓN — los ocho bloqueantes]]. Mientras uno solo siga abierto, publicar los textos te deja peor que no publicarlos.

- [ ] Consentimiento expreso de transferencia, con casilla separada y prueba del lado del servidor. *Hay código; falta verificar*
- [ ] Botón de Arrepentimiento en el primer acceso, con constancia en 24 h. *Hay código; falta verificar que el correo llegue*
- [ ] Botón de Baja de Servicio, en la misma ubicación. *Hay código; falta verificar*
- [ ] Restringir lo que ve el complejo y cerrar las dos fugas. *Hay código; falta verificar desde las dos puntas*
- [ ] WhatsApp fuera del código **y de las variables de Vercel**. *Falta borrar las variables*
- [ ] Aceptación del acuerdo por los complejos en el alta. *Hay código; falta el texto final del abogado*
- [ ] CUIT de monotributo y domicilio
- [ ] Revisión final del abogado, más el correo de privacidad y el horario de atención definidos

## Verificación técnica pendiente

- [x] Verificación de `main` (`49fe6c5`) el 08/12/2026. Pasaron type-check, lint, build, 145 tests (4 omitidos) y los cuatro scripts SQL de integración local.
- [x] Migraciones de producción verificadas con la CLI contra `kgesjcpyvesqgcouorlz`. Coinciden con el repo hasta la `057`.
- [x] Suspendidas las tres cuentas del seed en producción el 08/12/2026. La consulta posterior confirmó 3 suspendidas y 0 sesiones.
- [ ] Prueba end-to-end de cobro contra el sandbox de Mercado Pago, que sigue pendiente desde la ronda 2.
- [ ] Probar `037`–`048` en una rama con preview y `seed.sql` antes de producción.
- [ ] Confirmar que los textos legales estén subidos al bucket y que el hash coincida.

## Bugs del panel del complejo

Encontrados el 27/11 leyendo el código, sin correr la app. El detalle, con archivo y criterio de listo, está en la [[Obsidian/04 Plan de trabajo/Hoja de ruta de producto#Etapa 0 · Bugs del panel del complejo|etapa 0 de la hoja de ruta]].

- [x] **B1** · El calendario fijo de 16 a 23 h esconde las reservas fuera de ese rango. *Grave* · Hecho en `46e636f` y `095ec1b` (rama `fix/etapa-0-panel`)
- [x] **B2** · La migración `051` evita solapamientos y está aplicada en producción.
- [x] **B3** · La reserva manual guarda fin 23:59, propone $15.000 y muestra el cartel de la migración 005 · Hecho en `230fa88` y `e4ae4d0` (rama `fix/etapa-0-panel`)
- [x] **B4** · El cobro de un turno manual pasado lo completa desde Caja (`053`). La policy de reseñas excluye al dueño y las reservas manuales. Consulta de producción del 08/12/2026: 0 autorreseñas.
- [x] **B5** · El «hoy» del panel está en UTC: desde las 21 h muestra el día siguiente · Hecho en `c1cd03a`, `1197171` y `23252c3` (rama `fix/etapa-0-panel`)
- [x] **B6** · «Ingresos estimados» suma el total histórico · Hecho en `479fd57` (rama `fix/etapa-0-panel`)
- [x] **B7** · Estados crudos o en inglés en el panel · Hecho en `a7911f2` (rama `fix/etapa-0-panel`)
- [x] **B8** · Panel por complejo verificado en local con dos predios y un empleado asignado a uno solo. Entrega del 09/12/2026.
- [x] **B9** · Las celdas vacías del calendario no hacen nada · Hecho en `e0541b8` (rama `fix/etapa-0-panel`)
- [x] **B10** · El cobro público usa `resolvePrice()`. Sigue pendiente la prueba de cobro completa con Mercado Pago sandbox.
- [x] **B11** · El toast de error de la reserva manual quedaba debajo del fondo del modal · Hecho en `e4ae4d0` (rama `fix/etapa-0-panel`)
- [x] **B12** · La grilla ancha del calendario estiraba toda la página del panel · Hecho en `095ec1b` (rama `fix/etapa-0-panel`)
- [x] **B13** · Las flechas del calendario no tenían nombre accesible · Hecho en `23252c3` (rama `fix/etapa-0-panel`)

### Deuda: fechas en UTC fuera del panel

Quedaron afuera de B5 a propósito. Encontradas el 27/11. La solución es la misma: `todayArgentina()` y `addDays()` de `src/lib/utils/dates.ts`.

- [ ] **«Mis reservas» del jugador** · `src/app/(main)/bookings/page.tsx:42-45`. Usa el huso del servidor, que en Vercel es UTC, para la fecha y la hora de ahora. Desde las 21 h, un turno de esa misma noche puede aparecer como pasado.
- [ ] **Promos de la home** · `src/app/(main)/page.tsx:86`. La fecha de «hoy» sale de UTC.
- [ ] **Grilla pública y reprogramación** · `src/components/venue/availability-grid.tsx:27` y `src/components/booking/reschedule-dialog.tsx:28`. Usan el huso del navegador. Funcionan en Argentina y fallan con un navegador en otro huso.
- [ ] **Webhook de Mercado Pago: el corte de «turno ya pasó» está corrido tres horas** · `src/app/api/webhooks/mercadopago/route.ts:120`. *Zona sensible.* Arma ``new Date(`${booking_date}T${start_time}`)`` sin huso, y en Vercel eso es UTC. Un turno de las 20 se toma como ya pasado desde las 17. Si un pago aprobado llega tarde, después de que el cron canceló la reserva por vencimiento, y faltan menos de tres horas para el turno, va a la cola de reembolso en vez de confirmarse. Se arregla con el `-03:00` explícito, como en `policy.ts:35`.
- Las demás ``new Date(`${fecha}T${hora}`)`` sin huso están bien, porque leen y muestran en el mismo huso o solo usan `getDay()`: `booking/[courtId]/page.tsx:44`, `create-pending-booking.ts:55`, `admin/page.tsx:96`, `bookings-client.tsx:75-76`, `in-app.ts:11` y, ya en el panel, `dashboard/page.tsx:110`. `reschedule-dialog.tsx:39`, `policy.ts:35` y `dates.ts:112` llevan `-03:00`.
- El cron de recordatorios (`src/app/api/cron/reminders/route.ts:39`) usa UTC a propósito: corre de mañana y la fecha coincide en los dos husos. Revisarlo solo si cambia el horario en `vercel.json`.

## Después del lanzamiento

Lo que falta para que un complejo elija El Potrero en lugar de AlquiláTuCancha está en la [[Obsidian/04 Plan de trabajo/Hoja de ruta de producto|hoja de ruta de producto]].

## Decisiones que te esperan

Ver [[Obsidian/06 Decisiones/Decisiones#Abiertas|Decisiones abiertas]].

## Bloqueos

| Bloqueo | Depende de | Destraba |
| --- | --- | --- |
| Identidad en los documentos | CUIT (0.1) | 4.3 y 4.4 |
| Texto final del acuerdo y de los legales | Abogado (0.2) | 3.8, 4.2 y 4.5 |
| Publicar | Los ocho del portón | Fase 4 |
