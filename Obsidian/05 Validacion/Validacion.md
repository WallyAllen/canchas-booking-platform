---
title: Validacion
aliases: [Validación]
tags: [elpotrero, validacion, indice]
tipo: indice
actualizado: 2026-11-27
---

# Validación

## Ciclo obligatorio

Lo exige [[AGENTS#Verification Loop]] antes de dar cualquier tarea por terminada:

1. `npm run type-check`, con cero errores de TypeScript.
2. `npm run lint`, con cero errores (incluye `jsx-a11y`).
3. `npm run test`, con todos los tests en verde.
4. `npm run build`, **obligatorio**. Atrapa imports rotos, `"use client"` mal ubicado, Server Components con handlers y páginas que crean un cliente de Supabase durante el prerender estático. Las cuatro cosas rompieron el deploy con el `type-check` en verde.

## Tests

| Tipo | Archivos |
| --- | --- |
| Unitarios | `policy`, `legal/documents`, `load-legal-source`, `mercadopago/oauth`, `templates`, `currency`, `dates`, `qrcode` y `utils` |
| Integración | `create-pending-booking`, `cancel-pending-booking`, `mercadopago-webhook`, `notification-outbox`, `rate-limit`, `reconciliation-actions`, `aviso-transferencia` y `email-errores` |

## Lo que los tests no cubren

- **RLS y triggers:** se verifican contra una base, no con Vitest. Probá como dueño de complejo y como visitante anónimo.
- **El cobro real:** solo lo confirma la prueba contra el sandbox de Mercado Pago.

## Registro de verificaciones

| Fecha | Commit | Qué se verificó | Resultado |
| --- | --- | --- | --- |
| | | | |

Ver también: [[Obsidian/05 Validacion/Auditorias|Auditorías]]
