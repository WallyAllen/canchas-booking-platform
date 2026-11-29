---
title: Estado actual
tags: [elpotrero, plan, estado]
tipo: estado
actualizado: 2026-11-28
---

# Estado actual

## Resumen vigente

**28/11/2026.** La etapa 0 del panel del complejo está en `main` con el merge `2764f64`: B1, B3, B5, B6, B7, B9 y B11 a B13. Se probó en el navegador contra Supabase local y está **desplegado en producción** (https://elpotrero-dev.vercel.app, deploy de `a45f999`). Quedan B2 y B4 (zona sensible, en una rama aparte), B8 (espera una decisión) y B10. Ver [[Obsidian/07 Operacion/Sesion 2026-11-28 Etapa 0 del panel|la sesión del 28/11]].

**27/11/2026.** El código de las fases 1 a 3 del [[Obsidian/04 Plan de trabajo/Plan de lanzamiento|plan de lanzamiento]] está en `main`, con las migraciones hasta la `048`. Lo que frena el lanzamiento ya no es programar: son **trámites y terceros** (CUIT, abogado, Registro Nacional), la **verificación en la base real** y la **prueba de cobro de punta a punta**.

> [!warning] Sin verificar
> Sobre `2764f64` pasan `type-check`, `lint`, `test` (133 tests) y `build`. Sigo sin saber qué migraciones están aplicadas en el Supabase real (`kgesjcpyvesqgcouorlz`): el MCP de Supabase de esta PC está conectado a otro proyecto, así que hay que mirarlo con la CLI y `--db-url` (ver [[docs/ai-memory/supabase-mcp-wrong-project]]). Las 48 migraciones sí se aplicaron sin error en local.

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

Ver [[Obsidian/04 Plan de trabajo/Pendientes y bloqueos|Pendientes y bloqueos]] para lanzar y la [[Obsidian/04 Plan de trabajo/Hoja de ruta de producto|hoja de ruta de producto]] para competir con AlquiláTuCancha. El 27/11 se encontraron nueve bugs en el panel del complejo (B1 a B9). El 28/11 se arreglaron seis, más tres que aparecieron al probar (B11 a B13). Quedan B2, B4, B8 y B10, y el hueco del insert de reservas (policy de `002`).
