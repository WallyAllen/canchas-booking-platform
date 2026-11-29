---
title: Funcionalidades
tags: [elpotrero, funcionalidades, indice]
tipo: indice
actualizado: 2026-11-27
---

# Funcionalidades

> [!note] Qué significa «En código»
> Que existan la ruta, la migración o el commit. **No** significa que esté verificado en producción ni que la migración esté aplicada en la base real. Cuando lo verifiques, cambiá el estado y dejá la evidencia en [[Obsidian/05 Validacion/Validacion|Validacion]].

| Funcionalidad | Estado | Evidencia |
| --- | --- | --- |
| [[Obsidian/03 Funcionalidades/Reserva y seña\|Reserva y seña]] | En código | `booking-wizard.tsx`, `create-pending-booking.ts`, tests de integración |
| [[Obsidian/03 Funcionalidades/Cancelacion y reprogramacion\|Cancelación y reprogramación]] | En código | `policy.ts` + test, `api/booking/cancel` y `api/booking/reschedule` |
| [[Obsidian/02 Arquitectura/Pagos\|Pagos: MP OAuth, QR y transferencia]] | En código, falta e2e | Migraciones `027`–`033` y `045` |
| [[Obsidian/03 Funcionalidades/Reseñas\|Reseñas]] | En código | Migraciones `024`, `039` y `046`, moderación en admin |
| [[Obsidian/03 Funcionalidades/Chat\|Chat]] | En código | Migraciones `009`, `010` y `030`, cron `purge-chat` |
| [[Obsidian/03 Funcionalidades/Legales y consentimiento\|Legales y consentimiento]] | En código, faltan trámites | Migraciones `037`–`041`, `047` y `048` |
| [[Obsidian/03 Funcionalidades/Panel de administracion\|Panel de administración]] | En código | Migración `044`, `src/lib/admin/audit-log.ts` |
| Búsqueda y mapa | En código | `/search`, `components/map/`, `components/search/` |
| Panel del complejo | En código | `/dashboard/*` (canchas, tarifas, grilla, reservas, bandeja y reseñas) |
| Notificaciones | En código | Ver [[Obsidian/02 Arquitectura/Notificaciones y crons\|Notificaciones y crons]] |
| [[Obsidian/03 Funcionalidades/Grilla configurable\|Grilla configurable]] | Propuesta | Hoja de ruta 2.1 |
| [[Obsidian/03 Funcionalidades/Turnos fijos\|Turnos fijos]] | Propuesta | Hoja de ruta 2.2 |
| [[Obsidian/03 Funcionalidades/Caja y cobro en el lugar\|Caja y cobro en el lugar]] | Propuesta | Hoja de ruta 3.1 |
| [[Obsidian/03 Funcionalidades/App de mostrador\|App de mostrador]] | Propuesta | Hoja de ruta 4.1 y 4.2 |

Las propuestas vienen de la [[Obsidian/04 Plan de trabajo/Hoja de ruta de producto|hoja de ruta de producto]].

Para agregar una funcionalidad nueva, usá la [[Obsidian/Plantillas/Plantilla de funcionalidad|plantilla de funcionalidad]].
