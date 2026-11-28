---
title: Cancelación y reprogramación
aliases: [Cancelación, Reprogramación]
tags: [elpotrero, funcionalidad, reserva, sensible]
tipo: funcionalidad
estado: en-codigo
actualizado: 2026-11-27
---

# Cancelación y reprogramación

> [!danger] Zona sensible
> `src/lib/booking/policy.ts` hace cuentas con plata. Ver [[Obsidian/02 Arquitectura/Zonas sensibles|Zonas sensibles]].

## Reglas

- Con **más de 6 h**: se devuelve la seña completa en dinero.
- Con **menos de 6 h**: se pierde la seña.
- **Reprogramación**: gratis hasta 2 h antes (`api/booking/reschedule`, `reschedule-dialog.tsx`).

## Huso horario

El bug del plan 1.1 está cerrado: la ventana se calcula en hora argentina. El test fija la hora del sistema en UTC explícito y el turno en hora argentina. Si un cambio hace que el test pase igual con el parseo sin offset, el test no está probando nada.

## Pendiente

- Plan 5.3: estado `no_show` y motivo de cancelación. Revisar si ya está.

Relacionado: [[Obsidian/01 Producto/Reglas de negocio|Reglas de negocio]]
