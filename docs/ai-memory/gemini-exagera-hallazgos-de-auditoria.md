---
name: gemini-exagera-hallazgos-de-auditoria
description: Gemini vía agy reporta hallazgos de audit-reports/ como abiertos aunque ya estén remediados; hay que cruzar cada uno contra el código.
metadata: 
  node_type: memory
  type: feedback
  originSessionId: e9af035f-858c-42f6-86bf-bab55fa5a8e2
  modified: 2026-09-05T19:58:21.195Z
---

En el diagnóstico del 2026-09-05, Gemini 3.1 Pro leyó `audit-reports/` y devolvió como
"todavía abiertos" varios hallazgos ya cerrados, además de inventar rutas:

- Dijo que la seña del 30% no se fuerza en backend → la migración 026 tiene un
  CHECK `>= 30 AND <= 100`.
- Dijo que el cron destruye reservas pagadas y que hay "pelea 3 vs 15 min" → la 029 ya
  separa MP (15 min) de transferencia (3 h) y nunca borra `awaiting_verification`.
- Dijo que `create-preference` no revalida el monto del payload → el monto lo calcula
  `createPendingBooking` server-side; del body solo salen title/courtId/date/time.
- Citó `src/lib/validators.ts` (no existe; es `src/lib/utils/validators.ts`) y
  `src/middleware.ts:38` para un bug que está en la línea 58.

**Why:** los reportes de auditoría describen el pasado. Un modelo que los resume sin
diffear contra el código actual produce un plan que ataca problemas ya resueltos, y las
líneas citadas mal hacen perder tiempo.

**How to apply:** de la salida de Gemini, tratá la *lista de temas* como pista y el
*veredicto* como no verificado. Antes de relayar cualquier hallazgo, abrí el archivo y
la migración correspondiente. Ver [[delegar-con-agy-no-gemini-cli]].
