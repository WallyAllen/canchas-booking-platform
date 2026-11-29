---
title: Grilla configurable
tags: [elpotrero, funcionalidad, complejo, sensible]
tipo: funcionalidad
estado: propuesta
actualizado: 2026-11-27
---

# Grilla configurable

## Qué hace

Para el **complejo**. Que la grilla refleje cómo funciona su predio: a qué hora abre y cierra cada día, cuánto dura un turno en cada cancha y qué horarios están cerrados por lluvia, mantenimiento o torneo. Hoy el panel asume de 16 a 23 h con turnos de 1 hora, y la grilla pública calcula las horas desde las tarifas: **las dos no coinciden** (bug B1 de la [[Obsidian/04 Plan de trabajo/Hoja de ruta de producto|hoja de ruta]]).

Partes:

1. **Horario por día de la semana**, editable en «Perfil del predio». La columna `venues.opening_hours` (JSONB) existe desde la `001` y nada la usa.
2. **Duración por cancha** (60, 90 o 120 minutos) respetada en calendario, wizard, disponibilidad y restricción de doble reserva. `courts.slot_duration_minutes` existe y se edita, pero el resto del sistema la ignora.
3. **Bloqueos**: una cancha cerrada en un rango de fecha y hora, con motivo (lluvia, mantenimiento, torneo, evento privado). Lo bloqueado no se ofrece online.
4. **Una sola fuente** de horas para el panel y la grilla pública.

## Dónde vive

| Pieza | Ruta o archivo |
| --- | --- |
| UI | `src/app/dashboard/schedule/page.tsx`, `components/dashboard/venue/venue-forms.tsx`, `components/venue/availability-grid.tsx` |
| API o acción | `src/app/dashboard/schedule/actions.ts`, `src/lib/booking/create-pending-booking.ts` |
| Migración | Nueva: restricción de exclusión por rango y tabla de bloqueos. Revisar `get_venue_availability` (`020`) |
| Tests | Integración: dos reservas que se solapan con turnos de 90 min deben fallar |

## Zonas sensibles

- **Doble reserva.** Hoy la protección es un índice único sobre `(court_id, booking_date, start_time)` (`008`). Con duraciones variables hace falta una restricción `EXCLUDE USING gist` sobre cancha y rango horario, excluyendo canceladas. Es plata: una doble reserva es una devolución.
- **Lluvia.** Según el acuerdo B2B, la lluvia en cancha descubierta obliga al complejo a devolver la seña. Un bloqueo por lluvia sobre reservas ya pagas tiene que disparar ese circuito, no solo cerrar la grilla.
- Probar en rama con preview y `seed.sql`. Ver [[Obsidian/02 Arquitectura/Zonas sensibles|Zonas sensibles]].

## ¿Lo promete algún texto legal?

La cláusula de devolución por lluvia del acuerdo B2B (`src/lib/legal/identity.ts`). Si los bloqueos la tocan, va con un test que la nombre (regla M1).

## Evidencia

Propuesta del 27/11/2026, sin código.
