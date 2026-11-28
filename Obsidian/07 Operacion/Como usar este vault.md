---
title: Como usar este vault
tags: [elpotrero, operacion, obsidian]
tipo: guia
actualizado: 2026-11-27
---

# Cómo usar este vault

## Abrirlo

En Obsidian: **Abrir carpeta como vault** → `C:\Users\fjbor\canchas-booking-platform`. La raíz del repo es el vault y la nota de entrada es [[Inicio]].

## Estructura

| Carpeta | Contenido |
| --- | --- |
| `Obsidian/00 Entrada` | Captura rápida. Las notas nuevas caen acá |
| `Obsidian/01 Producto` | Qué es, roles y reglas de negocio |
| `Obsidian/02 Arquitectura` | Stack, zonas sensibles, base, pagos y notificaciones |
| `Obsidian/03 Funcionalidades` | Una nota por capacidad, con estado y evidencia |
| `Obsidian/04 Plan de trabajo` | Estado actual, plan de lanzamiento y pendientes |
| `Obsidian/05 Validacion` | Ciclo de verificación, tests y auditorías |
| `Obsidian/06 Decisiones` | Decisiones cerradas y abiertas |
| `Obsidian/07 Operacion` | Comandos, deploy, sesiones e índice de fuentes |
| `Obsidian/Adjuntos` | Imágenes y archivos pegados |
| `Obsidian/Plantillas` | Decisión, funcionalidad, migración y sesión |

## Reglas

- **Las fuentes originales mandan.** `AGENTS.md`, `PLAN-LANZAMIENTO.md`, `audit-reports/` y `docs/ai-memory/` son la verdad. Las notas del vault las organizan, las cruzan con el código y enlazan; no las copian.
- **Cada estado lleva evidencia:** un archivo, una migración, un commit o una verificación con fecha.
- **Nada de secretos:** ni valores de variables, ni datos de jugadores, ni comprobantes reales.
- Los enlaces se escriben con ruta absoluta (`[[Obsidian/...]]`), igual que en AppCeluPC.

## Plantillas

Con el plugin nativo Templates, desde la paleta: **Insertar plantilla**.

## Qué se versiona

De `.obsidian/` solo se versionan `app.json`, `core-plugins.json`, `templates.json` y `bookmarks.json`. El workspace, la caché y los plugins quedan locales.

## Carpetas ignoradas

`src/`, `supabase/`, `node_modules/` y las demás carpetas de código están en `userIgnoreFilters`: no aparecen en la búsqueda ni en el grafo.
