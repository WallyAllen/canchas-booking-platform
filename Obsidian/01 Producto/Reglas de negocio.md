---
title: Reglas de negocio
tags: [elpotrero, producto, negocio]
tipo: referencia
fuente: AGENTS.md
actualizado: 2026-11-27
---

# Reglas de negocio

La fuente canónica es [[AGENTS#Key Business Rules]]. Si esta nota y `AGENTS.md` no coinciden, manda `AGENTS.md`, y hay que corregir esta nota.

| Regla | Detalle | Dónde vive en el código |
| --- | --- | --- |
| Seña | Mínimo **30%** del total, siempre digital | `CHECK` en migración `026` y clamp en `dashboard/venue/actions.ts` |
| Cancelación con más de 6 h | Se devuelve la seña completa **en dinero**, en 10 días hábiles | `src/lib/booking/policy.ts` |
| Cancelación con menos de 6 h | Se pierde la seña | `src/lib/booking/policy.ts` |
| Reprogramación | Gratis hasta 2 h antes | `api/booking/reschedule` |
| Reseñas | Solo con una reserva completada en ese complejo | Migraciones `024`, `039` y `046` |
| Créditos | **Eliminados** (migración `036`) | No reintroducir |

> [!danger] Zona sensible
> `policy.ts` maneja plata y ya tuvo un bug de huso horario: un turno de las 20:00 ART se leía como 20:00 UTC, y la ventana de 6 h quedaba corrida 3 h en contra del usuario. El test no lo detectaba porque replicaba el mismo error. Ver [[Obsidian/02 Arquitectura/Zonas sensibles|Zonas sensibles]].

## Cuándo devuelve el complejo

Según el acuerdo B2B (`src/lib/legal/identity.ts`), el complejo devuelve la seña en estos casos: cancelación del propio complejo o error de grilla (de oficio), cancelación del jugador con más de 6 h, arrepentimiento ejercido a tiempo y lluvia en cancha descubierta.
