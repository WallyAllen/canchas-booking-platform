---
title: "{{title}}"
tags: [elpotrero, migracion, sensible]
tipo: migracion
aplicada: false
fecha: {{date}}
---

# {{title}}

> [!danger] Zona sensible
> Las migraciones fallan en silencio. Ver [[Obsidian/02 Arquitectura/Zonas sensibles|Zonas sensibles]].

## Qué cambia

Tablas, policies, triggers, funciones y vistas.

## Invariante que preserva

## Checklist

- [ ] Las funciones `SECURITY DEFINER` llevan `SET search_path = public, pg_temp`.
- [ ] No hay ninguna policy de `venue_admin` sobre `profiles`.
- [ ] `src/types/database.ts` está actualizado.
- [ ] Probada en una rama con preview y `seed.sql`.
- [ ] Verificada como dueño de complejo **y** como visitante anónimo.
- [ ] Aplicada en la base real y confirmada con `supabase migration list --db-url`.
