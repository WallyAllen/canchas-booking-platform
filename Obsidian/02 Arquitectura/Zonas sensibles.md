---
title: Zonas sensibles
tags: [elpotrero, arquitectura, seguridad]
tipo: referencia
fuente: AGENTS.md
actualizado: 2026-11-27
---

# Zonas sensibles

> [!danger] Fallan en silencio
> En estas zonas un error compila, pasa lint y tests, y deja el agujero abierto. Antes de cambiar algo, leé las migraciones y los callers, escribí qué invariante preservás y **no delegues el cambio** a un modelo o herramienta menos capaz.

| Ruta | Lo que está en juego |
| --- | --- |
| `supabase/migrations/` | Policies RLS y triggers. Un hueco expone la tabla `profiles` entera |
| `src/app/api/webhooks/` | Confirmación de pago. Si falla, las reservas pagadas nunca se confirman |
| `api/booking/create-preference/` y `create-transfer/` | Cálculo de precio y seña |
| `src/lib/booking/policy.ts` | Devolución por cancelación: cuentas con plata y huso horario |
| `src/middleware.ts` | Único portón de `/dashboard` y `/admin`. Un throw da 500 en todo el sitio |
| Todo lo que llame a `createAdminClient` | Usa `service_role` y saltea RLS |

## Fallas que ya pasaron en este repo

Las tres compilaron y pasaron lint:

1. **Chequeo de `service_role` contra un GUC de PostgREST retirado en la v9.** Rompió en silencio la confirmación de pagos. Lo arregló `021` con `auth.role() = 'service_role'`.
2. **Policy de insert de reseñas sin atar `venue_id` a la reserva real.** Permitía bombardear de reseñas a otro complejo. Lo arregló `024`.
3. **Página `/upgrade` sin proteger.** Cualquier usuario logueado se daba `platform_admin`. Se eliminó.

## Reglas que no se rompen

- Nunca una policy de `venue_admin` sobre `profiles`. El complejo lee contactos desde la vista `venue_booking_contacts`.
- Las funciones `SECURITY DEFINER` llevan `SET search_path = public, pg_temp`.
- El webhook de Mercado Pago **falla cerrado** en producción si falta `MP_WEBHOOK_SECRET`.
- Las migraciones se prueban en una rama con preview y `seed.sql`, y se verifican desde las dos puntas: como dueño de complejo y como visitante anónimo.

Relacionado: [[Obsidian/02 Arquitectura/Base de datos y migraciones|Base de datos y migraciones]] · [[Obsidian/05 Validacion/Auditorias|Auditorías]]
