---
title: Hoja de ruta de producto
aliases: [Roadmap, Plan de producto, Competir con ATC]
tags: [elpotrero, plan, producto, roadmap]
tipo: plan
actualizado: 2026-11-27
---

# Hoja de ruta de producto

**27/11/2026.** El [[Obsidian/04 Plan de trabajo/Plan de lanzamiento|plan de lanzamiento]] resuelve lo legal para poder publicar. Esta nota resuelve lo otro: que un complejo **elija** El Potrero en lugar de AlquiláTuCancha o del cuaderno. Hoy el producto es un buen canal de reservas con un panel básico. Lo que falta es lo que el canchero abre todos los días: grilla real, turnos fijos y caja.

> [!warning] Cómo se armó
> Los bugs de la etapa 0 salen de leer el código el 27/11 sobre `main` (`7c54f9e`). No corrí la app ni los tests. Antes de arreglar cada uno, reproducilo. La comparación con ATC está en [[Obsidian/01 Producto/Competencia AlquilaTuCancha|Competencia AlquilaTuCancha]].

## Etapas

```mermaid
flowchart LR
    E0["Etapa 0<br/>Bugs del panel"] --> E2
    E1["Etapa 1<br/>Lanzamiento legal<br/>(plan existente)"] --> L((Lanzar))
    E0 --> L
    E2["Etapa 2<br/>Grilla real y<br/>turnos fijos"] --> E3
    E3["Etapa 3<br/>Caja, clientes<br/>y aviso en vivo"] --> E4
    E4["Etapa 4<br/>Mostrador y extras"]
    L -.piloto con complejos.-> E2
```

La etapa 0 y la 1 corren en paralelo: una es código y la otra son trámites. Con las dos cerradas se lanza con un piloto de pocos complejos. Las etapas 2 y 3 se construyen con lo que digan esos complejos.

---

## Etapa 0 · Bugs del panel del complejo

Son todos del lado del complejo. Ninguno rompe el build, y varios hacen que el canchero vea algo distinto de lo que pasa.

- [x] **B1 · El calendario esconde reservas** — `grave` · hecho en `46e636f` y `095ec1b` (rama `fix/etapa-0-panel`)
  La grilla del panel está fija de 16 a 23 h. Una reserva fuera de ese rango se descarta en silencio (`if (index === -1) return null // Fuera de horario`). La grilla pública ya calcula las horas desde las tarifas, así que un jugador puede reservar a las 10 y el complejo **no lo ve en el calendario**.
  *`src/app/dashboard/schedule/page.tsx:53` · `manual-booking-modal.tsx:18`*
  **Listo cuando:** las horas del calendario salen de las tarifas o del horario del complejo, igual que en `availability-grid.tsx`, y una reserva a las 10 aparece.
  **Resuelto:** las horas salen de `src/lib/utils/scheduleHours.ts`, compartido con la grilla pública. El panel suma además la hora de cada reserva del día, así no esconde una reserva fuera de tarifa. Test en `scheduleHours.test.ts`.

- [ ] **B2 · Se pueden pisar turnos de distinta duración** — `grave` · `zona sensible`
  `courts.slot_duration_minutes` existe y se edita en `court-form-modal.tsx`, pero la única protección contra doble reserva es un índice único sobre `(court_id, booking_date, start_time)` (migración `008`). Con turnos de 90 minutos, una reserva a las 20:00 y otra a las 21:00 conviven sin error. El calendario además dibuja todo como bloques de 1 hora.
  *`supabase/migrations/008_fix_booking_constraint.sql`*
  **Listo cuando:** una restricción de exclusión por rango horario (`btree_gist` sobre cancha y rango, excluyendo canceladas) rechaza el solapamiento, con test de integración. Probar en rama con preview antes de producción.

- [x] **B3 · La reserva manual está a medio hacer** · hecho en `230fa88` y `e4ae4d0` (rama `fix/etapa-0-panel`)
  Guarda `end_time: "23:59:00"` fijo, propone $15.000 como precio (el mismo bug que el 1.4 arregló del lado del jugador), no mira las tarifas, le muestra al canchero «debes correr la migración 005 en Supabase» y avisa los errores con `alert()`.
  *`src/app/dashboard/schedule/actions.ts` · `manual-booking-modal.tsx:72,77`*
  **Listo cuando:** el fin es inicio + duración de la cancha, el precio sugerido sale de `pricing_rules`, el cartel desaparece y los errores usan el toast.
  **Resuelto:** el fin sale de `src/lib/booking/slotEndTime.ts`. Se acepta hasta las 24:00 y se rechaza un turno que pasa de medianoche, porque la columna `TIME` y el cron de la `023` no lo soportan; eso llega con la grilla configurable. El precio sale de `resolvePrice()` en `src/lib/booking/resolvePrice.ts`, donde gana la promo activa. La acción devuelve `{ error }` y el modal lo muestra con el toast.
  > [!warning] El flujo público también guarda `end_time: '23:59:00'`
  > Está en `create-pending-booking.ts:91`, en zona sensible. Hay que corregirlo, y corregir las reservas existentes, antes de la restricción de B2. Si no, todas las reservas del día se solapan y la segunda de cada cancha se rechaza.

- [ ] **B4 · Las reservas manuales nunca se completan**
  Se crean con `payment_status: "pending"` y el cron de la `023` solo completa las que están `paid`. Quedan «confirmadas» para siempre y ensucian las métricas.
  *`schedule/actions.ts` · migración `023`*
  **Listo cuando:** al cargar o al cobrar un turno manual se puede marcar como cobrado. Se resuelve del todo con la [[Obsidian/03 Funcionalidades/Caja y cobro en el lugar|caja]].
  > [!danger] Primero, que el dueño no pueda reseñar su propio complejo — `zona sensible`
  > La reserva manual se guarda con `user_id` del dueño. Si queda `paid`, el cron de la `023` la completa, y la policy de INSERT de `reviews` (`024`) no excluye al dueño: podría dejar una reseña por cada turno manual cobrado, y `review-section.tsx` hasta le muestra el formulario. Por la API ya es posible hoy, porque `protect_booking_fields` le deja cambiar `status` y `payment_status` de las reservas de su complejo.
  > **Arreglo:** una policy de INSERT en `reviews` que excluya al dueño del complejo (`NOT EXISTS` sobre `venues` con `owner_id = auth.uid()` e `id = reviews.venue_id`). Va en la rama de zona sensible junto con B2, con un test de integración: el dueño no puede reseñar su complejo y un jugador con reserva completada sí.
  > **Revisar en la base real** si ya hay reseñas de dueños sobre sus complejos, con la CLI y `--db-url`: el MCP de Supabase apunta a otro proyecto ([[docs/ai-memory/supabase-mcp-wrong-project]]). Consulta: `select count(*) from reviews r join venues v on v.id = r.venue_id where v.owner_id = r.user_id;`
  > **Después**, en `fix/etapa-0-panel`: la casilla «Ya está cobrado» en la reserva manual.
  > La conciliación de la `032` no ve una reserva `paid` sin pago de Mercado Pago: solo se alimenta del webhook cuando llega un pago sin reserva.
  > La 032 no lo bloquea; solo falta la policy de reviews.

- [x] **B5 · El «hoy» del panel está en UTC** · hecho en `c1cd03a`, `1197171` y `23252c3` (rama `fix/etapa-0-panel`)
  `new Date().toISOString().split('T')[0]` da la fecha de Greenwich. Desde las 21 h de Argentina, el resumen y el calendario muestran el día siguiente. Es la misma familia que el bug del 1.1.
  *`src/app/dashboard/page.tsx:51` · `schedule/page.tsx:27`*
  **Listo cuando:** la fecha sale de un helper de `src/lib/utils/dates.ts` con zona `America/Argentina/Buenos_Aires`, y un test fija la hora en 23:30 ART y espera el día correcto.
  **Resuelto:** el helper `todayArgentina()` ya existía y el panel no lo usaba. Ahora formatea con `Intl.DateTimeFormat('en-CA', { timeZone })` y lo usan el resumen, el calendario y el botón «Hoy», que la nota no listaba. Las flechas suman días con `addDays()` sobre la cadena. Los cálculos de fecha fuera del panel quedaron como deuda en [[Obsidian/04 Plan de trabajo/Pendientes y bloqueos#Deuda: fechas en UTC fuera del panel|Pendientes y bloqueos]].
  **Probado en el navegador el 28/11:** con Next en `TZ=UTC` y Windows a las 22:30, la rama mostró el 28 en el calendario, en el resumen y con «Hoy», y `main` mostró el 29 en los tres. Ojo: un proceso Node que ya estaba corriendo no toma el cambio manual del reloj de Windows; hay que reiniciar el servidor después de cambiar la hora.

- [x] **B6 · «Ingresos estimados» no dice nada útil** · hecho en `479fd57` (rama `fix/etapa-0-panel`)
  Suma el `total_price` histórico de todo lo confirmado o pagado. No separa la seña cobrada online del saldo que falta cobrar en el lugar ni se limita a un período.
  *`src/app/dashboard/page.tsx:54-56`*
  **Listo cuando:** muestra la seña cobrada del mes y el saldo a cobrar hoy. Se termina de definir con la caja.
  **Resuelto:** las dos cuentas están en `src/lib/booking/panelMetrics.ts`, con tests.
  - **Seña cobrada este mes:** suma la seña de las reservas `paid` cuyo `created_at` cae en el mes, en hora argentina. No hay columna con la fecha del pago, y la seña se paga al reservar. Incluye la seña que el complejo retiene por una cancelación con menos de 6 h, y no la devuelta (`refunded`).
  - **Saldo a cobrar hoy:** el total menos la seña pagada, de las reservas `confirmed` de hoy. Una manual pagada cuenta como cobrada entera, para cuando exista la casilla de B4.
  - Hay que revisar las dos definiciones con la caja.

- [x] **B7 · Textos crudos o en inglés** · hecho en `a7911f2` (rama `fix/etapa-0-panel`)
  El resumen muestra el estado tal cual viene de la base («confirmed»), el menú dice «Overview» y el listado de reservas dice «No Show».
  *`dashboard/page.tsx:119` · `Sidebar.tsx` · `bookings-client.tsx:187`*
  **Listo cuando:** las etiquetas de estado viven en un solo lugar y todo el panel las usa.
  **Resuelto:** las etiquetas viven en `src/lib/booking/statusLabels.ts` y las usan el resumen y el listado. Era peor de lo anotado: el listado rotulaba «No Show» a toda reserva `pending`, y el calendario del listado mostraba «Pend.» para una reserva reembolsada.
  **Queda afuera del panel:** «Mis reservas» del jugador tiene su propio mapa, con «No-show», en `src/app/(main)/bookings/page.tsx:69`. Se puede pasar a `statusLabels.ts`.

- [ ] **B8 · El panel solo ve el primer complejo**
  Resumen y calendario toman `venues[0]`. Un dueño con dos predios no puede manejar el segundo.
  **Depende de:** la decisión «¿un dueño, varios complejos?» en [[Obsidian/06 Decisiones/Decisiones#Abiertas|Decisiones]].

- [x] **B9 · Las celdas vacías del calendario no hacen nada** · hecho en `e0541b8` (rama `fix/etapa-0-panel`)
  Tienen `cursor-pointer` y cambian de color al pasar el mouse, pero no tienen acción.
  **Listo cuando:** clic en una celda libre abre la reserva manual con cancha y hora cargadas.
  **Resuelto:** una celda libre es un `<button>` con `aria-label` («Cargar turno en <cancha> a las HH:00») y foco visible, y una ocupada no tiene acción. Ocupada quiere decir que hay una reserva vigente que empieza a esa hora; una cancelada libera la celda, como el índice de la `008`. Un turno de 90 minutos todavía no marca la celda siguiente: eso llega con B2.

- [ ] **B10 · El cobro puede no aplicar la promo** — `zona sensible`
  El cobro público toma `rules[0]` sin orden: la promo puede no aplicarse y el precio cobrado puede diferir del mostrado. `saveOffers` guarda una tarifa base de todo el día y las promos encima, así que un mismo horario tiene dos filas, y sin `order` no hay garantía de cuál viene primero. Además la consulta toma el fin de la franja como inclusivo, mientras que la grilla lo toma como exclusivo.
  *`src/lib/booking/create-pending-booking.ts:58-75`*
  **Listo cuando:** `create-pending-booking` usa `resolvePrice()` de `src/lib/booking/resolvePrice.ts`, con un test que cubra base más promo en los dos órdenes.

- [x] **B11 · El toast de error quedaba debajo del modal** · hecho en `e4ae4d0` (rama `fix/etapa-0-panel`). Encontrado al probar B3: viewport de toasts y fondo del diálogo en `z-50`; el toast pasa a `z-[100]`.
- [x] **B12 · La grilla ancha estiraba toda la página** · hecho en `095ec1b` (rama `fix/etapa-0-panel`). Encontrado al probar B1: el `<main>` del panel no tenía `min-w-0` y en 1024 px dejaba las flechas y «Nuevo Turno» fuera de pantalla.
- [x] **B13 · Flechas del calendario sin nombre accesible** · hecho en `23252c3` (rama `fix/etapa-0-panel`). Encontrado al probar B5: ahora dicen «Día anterior», «Día siguiente» y «‹fecha›, ir a hoy».

---

## Etapa 1 · Lanzamiento legal

No se repite acá: el portón de los ocho bloqueantes, la verificación técnica y las decisiones abiertas están en [[Obsidian/04 Plan de trabajo/Pendientes y bloqueos|Pendientes y bloqueos]].

Dos cosas de producto que tienen que estar resueltas antes del piloto:

- [ ] **Precio para el complejo.** Abono, comisión o gratis durante el piloto. Sin esto no hay qué ofrecer. Es la fila «Comisión de la plataforma» de [[Obsidian/06 Decisiones/Decisiones#Abiertas|Decisiones]].
- [ ] **Prueba de cobro de punta a punta** contra el sandbox de Mercado Pago, con un complejo de prueba conectado por OAuth.

---

## Etapa 2 · Grilla real y turnos fijos

Es la base de todo lo que sigue. Sin grilla real, el canchero mantiene el cuaderno en paralelo y El Potrero queda como un canal más.

- [ ] **2.1 · [[Obsidian/03 Funcionalidades/Grilla configurable|Grilla configurable]]**
  Horario de apertura por día (`venues.opening_hours` ya existe y nadie lo usa), duración por cancha respetada en todo el sistema y bloqueos por lluvia, mantenimiento o torneo. Arranca con B1, B2 y B9.

- [ ] **2.2 · [[Obsidian/03 Funcionalidades/Turnos fijos|Turnos fijos]]**
  El equipo que juega todos los martes a las 21. Es el grueso de la facturación de una cancha y lo primero que un canchero pregunta. Depende de 2.1.

- [ ] **2.3 · Calendario semanal**
  Hoy el calendario es de un día. El canchero piensa en semanas: ver de un vistazo qué huecos quedan.

- [ ] **2.4 · Revisar la carga de tarifas**
  `pricing_rules` ya permite precio por franja y día. Falta comprobar que cargar una semana entera no sea tedioso: copiar un día a otro, aplicar a todas las canchas.

---

## Etapa 3 · Operación diaria

Lo que hace que el panel se abra todos los días y no solo cuando entra una reserva online.

- [ ] **3.1 · [[Obsidian/03 Funcionalidades/Caja y cobro en el lugar|Caja y cobro en el lugar]]**
  Cobrar el saldo cuando llega el equipo, registrar gastos y cerrar la caja del día. Resuelve B4 y B6.

- [ ] **3.2 · Clientes**
  Una ficha por cliente del complejo: nombre, teléfono, historial **en ese complejo**, deuda, faltas y notas. Cablea el `no_show` del plan 5.3.
  > [!danger] Privacidad
  > La cláusula 4.1 promete que un complejo no ve el historial del jugador en otros complejos. La ficha solo puede leer de `venue_booking_contacts` (`038`) y de los clientes manuales que carga el propio complejo. Nunca una policy de `venue_admin` sobre `profiles`. Los datos que carga el complejo entran en la privacidad B2B pendiente (plan 5.8).

- [ ] **3.3 · Aviso en vivo**
  Que el panel suene y notifique cuando entra una reserva, una transferencia a verificar o un mensaje. Supabase Realtime en el panel y notificaciones del navegador. Push al celular llega con la PWA (4.1).

- [ ] **3.4 · Turno liberado**
  Cuando alguien cancela, el horario vuelve a estar a la venta y se avisa a quien lo había pedido. Ver si conviene una lista de espera simple.

- [ ] **3.5 · Estadísticas**
  Ocupación por franja y por cancha, ingresos por medio de pago, cancelaciones y clientes frecuentes. Es lo que le muestra al dueño que el sistema le sirve.

---

## Etapa 4 · Mostrador y extras

- [ ] **4.1 · Panel como PWA**
  Manifest, service worker y push. Se instala en la PC del mostrador y en el celular del dueño con el mismo código. Ver [[Obsidian/03 Funcionalidades/App de mostrador|App de mostrador]].

- [ ] **4.2 · App de escritorio con Tauri**, solo si la PWA no alcanza
  Para lo que el navegador no hace: imprimir tickets, arrancar con Windows, atajos de teclado, modo kiosco.

- [ ] **4.3 · Empleados con permisos**
  El encargado de la noche cobra y carga turnos, pero no ve los totales ni la configuración. Depende de una decisión abierta.

- [ ] **4.4 · Buffet y stock**
  Venta de bebidas y comida, cargada a la caja. ATC lo ofrece, y en muchos complejos es plata que importa.

- [ ] **4.5 · WhatsApp**
  Confirmaciones y recordatorios. Vuelve solo con contrato firmado y declarado en la tabla de proveedores (decisión cerrada).

- [ ] **4.6 · Link y QR propios del complejo**
  Para que el complejo comparta su página de reservas en Instagram y pegue un QR en el mostrador.

- [ ] **4.7 · Torneos, ligas y clases**
  Más adelante, si los complejos del piloto lo piden.

---

## Orden sugerido

1. **B1, B5 y B3:** se ven el primer día que un complejo usa el panel.
2. **B2:** es la condición para ofrecer turnos de 90 minutos sin riesgo de doble reserva.
3. En paralelo, los trámites de la [[Obsidian/04 Plan de trabajo/Pendientes y bloqueos|etapa 1]].
4. **Piloto** con dos o tres complejos de La Plata. Les cargás vos la grilla y sus turnos fijos.
5. **Grilla configurable**, después **turnos fijos** y después **caja**: cada una necesita la anterior.
6. **Aviso en vivo** y **PWA**, que juntas reemplazan la necesidad de una app de escritorio.
7. **Clientes** y **estadísticas**.
8. El resto según lo que pida el piloto.

## Reglas que siguen valiendo

- Cada cambio de RLS, trigger o restricción se prueba en una rama con preview y `seed.sql`, desde las dos puntas. Ver [[Obsidian/02 Arquitectura/Zonas sensibles|Zonas sensibles]].
- Cada funcionalidad nueva que un texto legal promete lleva un test que nombra la cláusula (regla M1).
- Antes de cerrar una tarea: `type-check`, `lint`, `test` y `build`.
