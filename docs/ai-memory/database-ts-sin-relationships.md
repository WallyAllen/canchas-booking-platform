---
name: database-ts-sin-relationships
description: "El tipo Database de ReservaYa fallaba por tres capas: faltaban Views/Functions/Enums/CompositeTypes, faltaban Relationships, y faltaban 10 columnas de las migraciones. Todo resuelto el 2026-09-05."
metadata: 
  node_type: memory
  type: project
  originSessionId: cb360007-e34d-48df-b746-7cc8498921ba
  modified: 2026-09-06T01:47:38.114Z
---

`src/types/database.ts` está escrito a mano (no lo generó `supabase gen types`, y no se
puede: `.env.local` no tiene connection string y el proyecto no está linkeado).

Tenía **tres** problemas apilados, y hay que revisarlos en este orden:

1. `Database['public']` declaraba solo `Tables`, sin `Views`/`Functions`/`Enums`/
   `CompositeTypes`. Esto es lo que hacía colapsar toda inferencia a `never`.
2. Faltaba `Relationships` en 9 de 11 tablas.
3. **El tipo estaba congelado en el esquema de las primeras migraciones**: faltaban 10
   columnas que las migraciones habían agregado y que el código ya usaba
   (`venues.require_deposit`, `venues.deposit_percentage`, `credits.venue_id`,
   `credits.used_at`, `credits.locked_for_booking_id`, `messages.image_url`,
   `bookings.updated_at/is_rescheduled/manual_client_name/reminder_sent`), y
   `bookings.deposit_amount`/`deposit_method` figuraban NOT NULL cuando la 004 los hizo
   nullables.

Los tres están arreglados y el repo quedó en **0 escapes de tipos** (venía de 178).

**Why:** el (3) es el que importa a futuro. Los `as any` sobre queries de Supabase no eran
descuido: eran parches para columnas que el tipo desconocía, y al taparlo dejaban de
avisar. Dos de esas columnas eran `deposit_percentage` (cuánta plata se cobra de seña) y
`credits.venue_id`. El mismo mecanismo —apagar el chequeo por default— dejó pasar que
`applyCredits` no bloqueara ningún crédito.

**How to apply:** cada vez que agregues una migración con `ADD COLUMN`, reflejala en
`database.ts` en el mismo commit. Para auditar deriva, comparar las columnas de
`CREATE TABLE` + `ADD COLUMN` de `supabase/migrations/` contra los bloques `Row`. Si
agregás una tabla, incluí su `Relationships` aunque sea `[]`; si agregás una función SQL
llamada por `.rpc()`, declarala en `Functions`.

Relacionado: [[gemini-exagera-hallazgos-de-auditoria]]
