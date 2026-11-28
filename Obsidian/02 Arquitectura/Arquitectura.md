---
title: Arquitectura
tags: [elpotrero, arquitectura, indice]
tipo: indice
fuente: AGENTS.md
actualizado: 2026-11-27
---

# Arquitectura

## Stack

| Capa | Tecnología |
| --- | --- |
| Framework | Next.js 14 (App Router) |
| Lenguaje | TypeScript estricto, sin `any` |
| Estilos | Tailwind CSS + shadcn/ui |
| Base de datos | PostgreSQL en Supabase, con RLS y `pg_cron` |
| Auth | Supabase Auth (Google y Facebook) |
| Pagos | Mercado Pago (OAuth por complejo, Checkout y QR) + transferencia |
| Mapas | Leaflet + OpenStreetMap |
| Correo | Resend, con outbox y reintentos |
| Deploy | Vercel (región `iad1`) + Supabase Cloud |
| Tests | Vitest (unitarios e integración) |

## Estructura

```
src/app/(auth)      login y callback OAuth
src/app/(main)      sitio público, reserva, perfil y legales
src/app/dashboard   panel del complejo
src/app/admin       panel de la plataforma
src/app/api         booking/*, cron/*, mercadopago/oauth/*, webhooks/mercadopago
src/lib             booking, legal, mercadopago, notifications, supabase, utils
supabase/migrations 001 a 048
test/integration    flujos de reserva, webhook, outbox y rate limit
```

## Notas

- [[Obsidian/02 Arquitectura/Zonas sensibles|Zonas sensibles]]: leé esto antes de tocar plata, permisos o datos.
- [[Obsidian/02 Arquitectura/Base de datos y migraciones|Base de datos y migraciones]]
- [[Obsidian/02 Arquitectura/Pagos|Pagos]]
- [[Obsidian/02 Arquitectura/Notificaciones y crons|Notificaciones y crons]]

## Convenciones clave

Las detalla [[AGENTS#Core Coding Conventions]]. Lo más fácil de olvidar:

- Archivos de componentes en `kebab-case.tsx`. El repo se migró entero a esta convención.
- Componentes de menos de 150 líneas.
- Usar las primitivas de `@/components/ui/` antes de crear una nueva.
- Reglas por zona en `.cursor/rules/` (`nextjs`, `accessibility`, `security` y `supabase`). La accesibilidad WCAG 2.2 AA es obligatoria.
