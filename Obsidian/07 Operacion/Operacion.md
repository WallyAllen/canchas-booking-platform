---
title: Operacion
aliases: [Operación]
tags: [elpotrero, operacion, indice]
tipo: indice
actualizado: 2026-11-27
---

# Operación

## Comandos

| Comando | Para qué |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run type-check` | `tsc --noEmit` |
| `npm run lint` | ESLint, con `jsx-a11y` |
| `npm run test` | Vitest |
| `npm run build` | Build de producción, obligatorio antes de cerrar |

## Deploy

- **Vercel**, región `iad1`, con tres crons diarios. Ver [[Obsidian/02 Arquitectura/Notificaciones y crons|Notificaciones y crons]].
- **Supabase Cloud**: las migraciones de `supabase/migrations/` se aplican a mano. Antes, probalas en una rama con preview.

## Variables de entorno

Los nombres están en `.env.local.example`. **Los valores nunca van en el vault.**

| Grupo | Variables |
| --- | --- |
| Supabase | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` |
| Mercado Pago | `MERCADOPAGO_ACCESS_TOKEN`, `MP_CLIENT_ID`, `MP_CLIENT_SECRET`, `MP_TOKEN_ENCRYPTION_KEY`, `MP_WEBHOOK_SECRET` |
| Correo | `RESEND_API_KEY`, `RESEND_FROM_EMAIL` |
| Identidad legal (opcionales) | `LEGAL_HOLDER_NAME`, `LEGAL_CUIT`, `LEGAL_ADDRESS`, `LEGAL_CONTACT_EMAIL`, `LEGAL_PRIVACY_EMAIL`, `LEGAL_SUPPORT_HOURS` |

> [!todo] Vercel
> Borrar `WHATSAPP_TOKEN` y `WHATSAPP_PHONE_NUMBER_ID` del dashboard (plan 1.2).

## Textos legales

Viven en `legal/`, local y fuera de git. Se suben al bucket privado `legal-documents` con `scripts/legal/upload-legal-docs.mjs`. En Node 20 hace falta `--experimental-websocket`.

## Herramientas de IA

- **Delegar lectura masiva a Gemini:** el binario es `agy --print`, no `gemini`. Ver [[docs/ai-memory/delegar-con-agy-no-gemini-cli]].
- **MCP de Supabase:** apunta a otro proyecto. Usá la CLI con `--db-url`. Ver [[docs/ai-memory/supabase-mcp-wrong-project]].
- **Memoria de la IA:** el índice es [[docs/ai-memory/MEMORY]].

## Notas

- [[Obsidian/07 Operacion/Continuar en otro chat|Continuar en otro chat]]
- [[Obsidian/07 Operacion/Registro de sesiones|Registro de sesiones]]
- [[Obsidian/07 Operacion/Indice de fuentes|Indice de fuentes]]
- [[Obsidian/07 Operacion/Como usar este vault|Como usar este vault]]
