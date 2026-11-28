---
name: supabase-mcp-wrong-project
description: El conector Supabase MCP de esta sesión no ve el proyecto real de ReservaYa; para migraciones usar la CLI con --db-url
metadata:
  node_type: memory
  type: project
  originSessionId: 6d69bfc7-520e-42c1-9f89-2ef8c10e118f
  modified: 2026-10-14T16:54:14.494Z
---

El proyecto Supabase real de ReservaYa es `kgesjcpyvesqgcouorlz` (URL en
`.env.local`: `NEXT_PUBLIC_SUPABASE_URL`). El Supabase MCP conectado a esta
sesión (`mcp__5fbd714a-...`) solo tiene acceso a una cuenta/organización
distinta: `list_projects` devuelve únicamente `mhmqyfwxrayqqjylwzob`
("WallyAllen's Project"), que es un proyecto de e-commerce no relacionado
(tablas `products`, `orders`, `checkout_sessions`...), sin ninguna tabla de
ReservaYa.

**Por qué importa:** cualquier tool call del Supabase MCP (`list_migrations`,
`execute_sql`, `get_advisors`, etc.) en esta sesión opera sobre el proyecto
equivocado, no sobre la base real de ReservaYa. Los resultados van a parecer
válidos (sin error de "project not found") pero son de otra base de datos.

**Cómo aplicar:** para cualquier verificación real de ReservaYa (estado de
migraciones, esquema, RLS, advisors), no confiar en el Supabase MCP de esta
sesión. Usar la Supabase CLI local contra la base real:

```bash
cd /Users/joakobrz/ReservaYa && set -a && source .env.local && set +a && supabase migration list --db-url "$SUPABASE_DB_URL"
```

Esto no requiere `supabase login` ni `supabase link`. Repetir con `--db-url`
para cualquier comando de la CLI que necesite apuntar a la base remota real.

Si en el futuro se reconecta el MCP a la cuenta correcta de Supabase (la que
tiene `kgesjcpyvesqgcouorlz`), esta nota queda obsoleta — verificar primero
con `list_projects` si el ref correcto ya aparece.
