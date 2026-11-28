---
title: Notificaciones y crons
tags: [elpotrero, arquitectura, notificaciones]
tipo: referencia
actualizado: 2026-11-27
---

# Notificaciones y crons

## Notificaciones

- **Canales:** correo con Resend (`src/lib/notifications/email.ts`) y notificaciones in-app (`in-app.ts`). **WhatsApp está eliminado** y vuelve recién con contrato firmado y declarado en la política.
- **Outbox con reintentos:** `outbox.ts` y `deliver.ts`, migración `035`. Los fallos de envío ya no se tragan.
- **Aviso masivo:** evento de anuncio (migración `043`) para notificar cambios de términos con 10 días de anticipación.
- **Purga:** el outbox se purga a los 90 días (migración `042`) porque guarda nombre, correo y teléfono.
- **Remitente:** sale de `RESEND_FROM_EMAIL`. Resend rechaza dominios sin verificar.

## Crons de Vercel (`vercel.json`)

| Ruta | Horario (UTC) | Qué hace |
| --- | --- | --- |
| `/api/cron/notifications` | `0 9 * * *` | Procesa el outbox |
| `/api/cron/reminders` | `0 11 * * *` | Aviso diario de los turnos «de hoy» |
| `/api/cron/purge-chat` | `0 4 * * *` | Purga el chat a los 12 meses, con sus imágenes |

> [!info] Una corrida por día
> El plan de Vercel no agenda crons con más de una corrida diaria. Por eso el recordatorio «2 h antes» pasó a ser un aviso diario.

## Crons en la base (`pg_cron`)

Cancelación de reservas abandonadas (`012`, `016`, `022` y `031`), auto-completado de reservas (`023`) y limpieza de rate limits (`034`).
