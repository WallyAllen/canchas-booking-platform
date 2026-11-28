# CLAUDE.md

@AGENTS.md

## Contexto adicional

- Reglas por zona (Next.js, accesibilidad, seguridad, Supabase): `.cursor/rules/*.mdc`.
- Memoria de sesiones anteriores: `docs/ai-memory/` (copia de la memoria local de Claude Code; el índice es `docs/ai-memory/MEMORY.md`).
- Antes de dar una tarea por terminada, corré la verificación de `AGENTS.md`, incluido `npm run build`.
- Los textos legales no están en git (la carpeta `legal/` es local). Se leen del bucket privado `legal-documents` (migración 048) y se suben con `scripts/legal/upload-legal-docs.mjs`.
