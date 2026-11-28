---
title: Continuar en otro chat
tags: [elpotrero, operacion, continuidad]
tipo: guia
actualizado: 2026-11-27
---

# Continuar en otro chat

## Al abrir una sesión

1. `git fetch` y `git pull --ff-only` en `main`.
2. Que la IA lea [[CLAUDE]], que importa [[AGENTS]].
3. Leer [[Obsidian/04 Plan de trabajo/Estado actual|Estado actual]] y [[Obsidian/04 Plan de trabajo/Pendientes y bloqueos|Pendientes y bloqueos]].
4. Si la tarea toca una [[Obsidian/02 Arquitectura/Zonas sensibles|zona sensible]], leer esa nota antes de empezar.

## Prompt de arranque

```
Proyecto El Potrero (canchas-booking-platform). Leé CLAUDE.md y AGENTS.md.
Estado y pendientes: Obsidian/04 Plan de trabajo/Estado actual.md y Pendientes y bloqueos.md.
Tarea de hoy: <...>
```

## Al cerrar una sesión

1. Correr el ciclo de [[Obsidian/05 Validacion/Validacion|validación]] completo, con `build` incluido.
2. Crear la nota de sesión con la [[Obsidian/Plantillas/Plantilla de sesion|plantilla de sesión]] y enlazarla en el [[Obsidian/07 Operacion/Registro de sesiones|registro]].
3. Actualizar el **Resumen vigente** de [[Obsidian/04 Plan de trabajo/Estado actual|Estado actual]].
4. Si se aprendió algo que no se deduce del código, agregarlo a `docs/ai-memory/` y a su índice.
