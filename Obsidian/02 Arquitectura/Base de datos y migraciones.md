---
title: Base de datos y migraciones
tags: [elpotrero, arquitectura, supabase]
tipo: referencia
actualizado: 2026-11-27
---

# Base de datos y migraciones

> [!warning] Qué está aplicado en la base real
> Que una migración esté en el repo no quiere decir que esté aplicada. Para verlo, usá la CLI contra la base real, **no el MCP de Supabase**, que apunta a otro proyecto (ver [[docs/ai-memory/supabase-mcp-wrong-project]]):
> `supabase migration list --db-url "$SUPABASE_DB_URL"` con las variables de `.env.local`.

## Mapa de migraciones

| Rango | Tema |
| --- | --- |
| `001`–`010` | Esquema inicial, RLS, recordatorios, créditos, señas por complejo y chat con adjuntos |
| `011`–`016` | Índices, cron de reservas abandonadas, aseguramiento de `profiles` y `bookings` |
| `017`–`026` | Fixes de la auditoría ronda 2: loophole de reprogramación, triggers, RPC de disponibilidad, `service_role`, auto-completar reservas, reseñas atadas al complejo, `updated_at` y piso de seña |
| `027`–`033` | Transferencia bancaria: datos de pago del complejo, estado `awaiting_verification`, cron con transferencias, imágenes privadas del chat, soft cancel y conciliación |
| `034`–`036` | Rate limiting, outbox de notificaciones y **eliminación de créditos** |
| `037`–`044` | Lanzamiento legal: registro de consentimientos, vista de contactos, borrado de reseñas, anonimización, pedidos de servicio (arrepentimiento y baja), purga del outbox, aviso masivo y acciones del panel de admin |
| `045`–`048` | Mercado Pago OAuth por complejo, reseñas públicas, acuerdo B2B y bucket de documentos legales |

## Tipos

`src/types/database.ts` tiene que coincidir con las migraciones. Ya se desincronizó una vez: le faltaban 10 columnas y eso tapaba errores. Ver [[docs/ai-memory/database-ts-sin-relationships]].

Para crear una nota de migración nueva, usá la [[Obsidian/Plantillas/Plantilla de migracion|plantilla de migración]].
