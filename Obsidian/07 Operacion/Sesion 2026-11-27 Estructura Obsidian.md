---
title: Sesion 2026-11-27 Estructura Obsidian
tags: [elpotrero, sesion]
tipo: sesion
fecha: 2026-11-27
commit: 7c54f9e
---

# Sesión 2026-11-27 · Estructura Obsidian

## Objetivo

Traer lo último de `main` y armar el vault de Obsidian del proyecto con la misma estructura que AppCeluPC.

## Hecho

- Dos pulls fast-forward: `f279994` → `3a612db` → `7c54f9e`, sin conflictos.
- Vault en la raíz del repo: configuración portable en `.obsidian/`, [[Inicio]] y las carpetas `Obsidian/00`–`07`, más `Adjuntos` y `Plantillas`.
- Tablero del plan de lanzamiento cruzado contra las rutas, las migraciones y los commits.
- `.gitignore`: se versiona solo la configuración portable de `.obsidian/`.

## Sin verificar

- No corrí `type-check`, `lint`, `test` ni `build`.
- Los estados 🟢 del [[Obsidian/04 Plan de trabajo/Plan de lanzamiento|plan]] se dedujeron de que el código existe, no de probarlo.
- No sé qué migraciones están aplicadas en Supabase.

## Pendientes heredados

Ver [[Obsidian/04 Plan de trabajo/Pendientes y bloqueos|Pendientes y bloqueos]].
