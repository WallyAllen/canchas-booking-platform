---
title: Estado actual
tags: [elpotrero, plan, estado]
tipo: estado
actualizado: 2026-12-09
---

# Estado actual

## Resumen vigente

**08/12/2026.** `main` y el remoto apuntan a `49fe6c5`, con grilla configurable, turnos fijos, operación diaria y mostrador instalable. Vercel reportó un despliegue exitoso para ese commit. Supabase de producción registra todas las migraciones del repo hasta la `057`.

En local pasaron type-check, lint, build, 145 tests (4 omitidos) y las integraciones SQL de grilla, turnos fijos, operación diaria y mostrador. Se suspendieron las tres cuentas del seed en producción y se verificaron 0 sesiones asociadas.

## Hitos

| Fecha | Hito |
| --- | --- |
| 24/08/2026 | Plan del MVP (`implementation_plan.md`, local) |
| 27/08/2026 | Chat completo, con lectura, adjuntos y fotos de complejos |
| 04/09/2026 | Auditoría ronda 2 y fixes de build y middleware |
| 05–08/09/2026 | Transferencia bancaria, outbox con reintentos, rate limiting, cero escapes de tipos y términos v1 |
| 13/09/2026 | [[PLAN-LANZAMIENTO]] escrito a partir de las decisiones legales |
| 14/09/2026 | Créditos y WhatsApp eliminados, botones legales, transferencia internacional y panel de admin |
| 27/11/2026 | Mercado Pago OAuth por complejo, QR, reseñas públicas, acuerdo B2B, textos legales desde Storage y contexto para la IA en el repo |
| 28/11/2026 | Etapa 0 del panel en `main` (`2764f64`) y entorno de prueba local con Supabase en Docker (`scripts/dev/`) |

## Ramas remotas

- `origin/feat/mp-oauth-reviews-acuerdo-b2b`: ya apunta al mismo commit que `main` (`7c54f9e`).
- `origin/audit/round-2-implementation`: no comparé su contenido contra `main`.

## Lo próximo

Para el piloto, completar la prueba de cobro con Mercado Pago sandbox y los pendientes legales y operativos. B8 se incluye en la entrega del 09/12/2026. Se verificó en local con dos predios y un empleado asignado a uno solo. Ver [[Obsidian/04 Plan de trabajo/Hoja de ruta de producto|Hoja de ruta de producto]] y [[Obsidian/04 Plan de trabajo/Pendientes y bloqueos|Pendientes y bloqueos]].
