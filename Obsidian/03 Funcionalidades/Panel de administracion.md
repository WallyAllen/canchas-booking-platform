---
title: Panel de administración
aliases: [Admin]
tags: [elpotrero, funcionalidad, admin, sensible]
tipo: funcionalidad
estado: en-codigo
actualizado: 2026-11-27
---

# Panel de administración

Lo usa `platform_admin`, en `/admin`.

| Sección | Qué hace |
| --- | --- |
| `/admin/users` | Ban, suspensión y cambio de rol. El usuario suspendido ve `/cuenta-suspendida` |
| `/admin/venues` | Activar y moderar complejos |
| `/admin/moderation` | Moderar reseñas |
| `/admin/reconciliation` | Conciliar pagos |

- **Auditoría:** `src/lib/admin/audit-log.ts` y la migración `044` registran quién hizo qué, cuándo y sobre qué registro.
- Antes de la `044`, estos botones eran JSX sin `onClick`, mientras los términos los describían como existentes (plan 5.5).

> [!question] Abierto
> ¿El alta de complejos es self-serve o moderada? Quedó sin decidir en la auditoría ronda 2. Ver [[Obsidian/06 Decisiones/Decisiones#Abiertas|Decisiones abiertas]].
