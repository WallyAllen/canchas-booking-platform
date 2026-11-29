---
title: Turnos fijos
aliases: [Abonados, Turnos recurrentes]
tags: [elpotrero, funcionalidad, complejo]
tipo: funcionalidad
estado: propuesta
actualizado: 2026-11-27
---

# Turnos fijos

## Qué hace

Para el **complejo**. Un equipo que reserva la misma cancha, el mismo día y a la misma hora todas las semanas. Es la mayor parte de lo que factura una cancha de fútbol 5. Si el canchero no puede cargarlos, sigue con el cuaderno y la grilla de El Potrero nunca está completa, así que la reserva online se vuelve un riesgo de doble reserva.

Qué tiene que poder hacer:

- Crear un turno fijo: cancha, día de la semana, hora, cliente, precio, desde cuándo y hasta cuándo (o sin fin).
- Saltear una semana («este martes no vienen») sin borrar el turno.
- Darlo de baja.
- Ver en el calendario cuáles son fijos y cuáles son sueltos.
- Que la grilla pública los muestre ocupados **antes** de que un jugador intente reservar.

## Dónde vive

| Pieza | Ruta o archivo |
| --- | --- |
| UI | Nueva sección o modal desde `src/app/dashboard/schedule/` |
| API o acción | Nueva server action en `dashboard/schedule/actions.ts` |
| Migración | Nueva tabla de turnos fijos y de excepciones por fecha |
| Tests | Integración: un turno fijo bloquea la reserva online de ese horario; saltear una semana la libera |

## Decisiones de diseño a tomar

- **Materializar o calcular.** O se generan las reservas de las próximas N semanas con un cron, o la disponibilidad combina reservas y turnos fijos al consultar. Materializar es más simple para el resto del sistema (calendario, caja, recordatorios) pero obliga a regenerar cuando cambia el turno.
- **Cobro.** ¿Se cobra en el lugar cada semana, por mes adelantado, o con seña online? Afecta a la [[Obsidian/03 Funcionalidades/Caja y cobro en el lugar|caja]]. Anotado en [[Obsidian/06 Decisiones/Decisiones#Abiertas|Decisiones]].
- **Cliente.** Un turno fijo puede ser de un jugador registrado o de alguien que el complejo carga a mano. Ver la ficha de clientes en la hoja de ruta (3.2).

## Zonas sensibles

Comparte la restricción de doble reserva de la [[Obsidian/03 Funcionalidades/Grilla configurable|grilla configurable]], que va primero. Si se materializan reservas, el cron corre con permisos de servicio: mismo cuidado que la `023`.

## ¿Lo promete algún texto legal?

Hoy no. Si los términos para jugadores o el acuerdo B2B lo mencionan, va con test (regla M1).

## Evidencia

Propuesta del 27/11/2026, sin código.
