---
title: Grilla configurable
tags: [elpotrero, funcionalidad, complejo, sensible]
tipo: funcionalidad
estado: publicada
actualizado: 2026-12-08
---

# Grilla configurable

## Qué hace

La grilla refleja cómo funciona el predio. El complejo define cuándo abre y cierra cada día, cuánto dura cada turno y qué horarios bloquea por lluvia, mantenimiento o torneo.

Partes:

1. **Horario por día de la semana**, editable en «Perfil del Complejo». Se guarda en `venues.opening_hours`.
2. **Duración por cancha** (60, 90 o 120 minutos), editable en «Mis Canchas» y aplicada al calendario, la disponibilidad y la reserva.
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

- **Doble reserva.** La `051` usa una restricción de exclusión por cancha y rango horario. Una reserva cancelada libera su intervalo.
- **Lluvia.** Según el acuerdo B2B, la lluvia en cancha descubierta obliga al complejo a devolver la seña. Un bloqueo por lluvia sobre reservas ya pagas tiene que disparar ese circuito, no solo cerrar la grilla.
- Probar en rama con preview y `seed.sql`. Ver [[Obsidian/02 Arquitectura/Zonas sensibles|Zonas sensibles]].

## ¿Lo promete algún texto legal?

La cláusula de devolución por lluvia del acuerdo B2B (`src/lib/legal/identity.ts`). Si los bloqueos la tocan, va con un test que la nombre (regla M1).

## Evidencia

Implementada en la rama `codex/grilla-configurable`. El panel abre en vista semanal y permite pasar al día. El dueño configura la apertura en Perfil del Complejo y edita la duración en Mis Canchas. La grilla pública, la reserva y la reprogramación consultan la misma disponibilidad.

La migración `051` recalcula los fines públicos guardados como 23:59 y agrega una restricción que impide cruzar reservas y bloqueos. En Supabase local se comprobaron los turnos de 90 minutos, los cruces de medianoche y la cancelación por lluvia en cancha descubierta. El complejo registra la devolución después de efectuarla. En navegador se probaron la vista semanal móvil, el guardado de horarios, los bloqueos y el acceso público a la reserva.

Publicada el 08/12/2026. La migración `051` corrigió las 16 horas de fin heredadas. Supabase confirmó que todas las reservas vigentes tienen su intervalo en la grilla. En producción se verificó la disponibilidad como visitante y la entrada al flujo de reserva. Las acciones con sesión de dueño y el checkout con sesión de jugador se probaron en local.
