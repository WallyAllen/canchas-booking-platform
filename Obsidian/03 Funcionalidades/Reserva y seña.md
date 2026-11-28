---
title: Reserva y seña
tags: [elpotrero, funcionalidad, reserva]
tipo: funcionalidad
estado: en-codigo
actualizado: 2026-11-27
---

# Reserva y seña

## Flujo

1. El jugador elige complejo, cancha y turno. La grilla sale de las **tarifas cargadas**, no de un rango fijo.
2. `create-pending-booking.ts` crea la reserva `pending` y bloquea el turno.
3. El jugador paga la seña (mínimo 30%) por Mercado Pago o por transferencia. Ver [[Obsidian/02 Arquitectura/Pagos|Pagos]].
4. El webhook o la verificación del complejo confirman la reserva.
5. Si abandona el checkout, la reserva **se cancela**, no se borra.

## Bugs ya cerrados

- Un complejo sin tarifas mostraba «Desde $0» y cobraba $15.000.
- Reintentar una reserva propia pendiente decía «turno ya reservado».
- Las rutas de reserva no tenían rate limiting ni validación de payload (SEC-10).

## Tests

`test/integration/create-pending-booking.test.ts`, `cancel-pending-booking.test.ts` y `rate-limit.test.ts`.

> [!todo] Plan 5.4
> La regla de las 6 h tiene que verse en el wizard antes de confirmar. Revisar si ya está. Ver [[Obsidian/04 Plan de trabajo/Plan de lanzamiento|Plan de lanzamiento]].
