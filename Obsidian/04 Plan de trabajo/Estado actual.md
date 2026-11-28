---
title: Estado actual
tags: [elpotrero, plan, estado]
tipo: estado
actualizado: 2026-11-27
---

# Estado actual

## Resumen vigente

**27/11/2026.** El código de las fases 1 a 3 del [[Obsidian/04 Plan de trabajo/Plan de lanzamiento|plan de lanzamiento]] está en `main`, con las migraciones hasta la `048`. Lo que frena el lanzamiento ya no es programar: son **trámites y terceros** (CUIT, abogado, Registro Nacional), la **verificación en la base real** y la **prueba de cobro de punta a punta**.

> [!warning] Sin verificar
> Este estado sale de cruzar el plan con las rutas, las migraciones y los commits presentes en el repo. No corrí `type-check`, `lint`, `test` ni `build` sobre `7c54f9e`, y no sé qué migraciones están aplicadas en Supabase.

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

## Ramas remotas

- `origin/feat/mp-oauth-reviews-acuerdo-b2b`: ya apunta al mismo commit que `main` (`7c54f9e`).
- `origin/audit/round-2-implementation`: no comparé su contenido contra `main`.

## Lo próximo

Ver [[Obsidian/04 Plan de trabajo/Pendientes y bloqueos|Pendientes y bloqueos]].
