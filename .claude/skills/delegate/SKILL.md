---
name: delegate
description: Delega a Gemini CLI tareas de alto volumen de lectura y baja devolución (resumir documentos grandes, barridos exploratorios, generar docs, transformaciones mecánicas verificables por el compilador). Usar cuando el usuario pide delegar, ahorrar tokens, "pasale esto a Gemini", o cuando una tarea requiere leer miles de líneas para devolver un resumen corto. NO usar para código que toque pagos, RLS, migraciones, auth o créditos.
---

# Delegación a Gemini (arbitraje de contexto)

## El principio

El costo de una sesión lo domina el **contexto acumulado**, no la generación de código.
Cada tool result se queda en contexto y se re-envía en cada turno. Escribir un fix de
6 líneas es barato; leer 14.000 líneas para encontrar dónde va, no.

Por eso la delegación **solo rinde cuando la tarea consume mucho texto y devuelve poco**.

## La regla de decisión

Delegá solo si se cumplen **ambas**:

1. **Ratio de compresión alto** — la entrada que Gemini consume es ≥20× lo que devuelve.
   - ✅ 14.000 líneas de reportes → 40 líneas de hallazgos filtrados (350:1)
   - ❌ 200 líneas de contexto → 150 líneas de código a revisar una por una (1.3:1)

2. **El resultado lo juzga un verificador mecánico, o es un artefacto que ibas a leer igual.**
   - ✅ `npm run type-check` / `npm run build` / `npm run test` dictaminan si está bien
   - ✅ Es un resumen o análisis: lo leés y evaluás en el momento
   - ❌ Es una propiedad de seguridad que solo se verifica razonando sobre invariantes
     — para revisarlo tenés que rehacer el trabajo, y el ahorro es cero o negativo

Si dudás, no delegues. El costo de revisar mal supera el ahorro.

## Zonas prohibidas

**Nunca** delegues cambios de código en:

| Ruta | Por qué |
|---|---|
| `supabase/migrations/` | Policies RLS y triggers. Un error acá expone `profiles` entera |
| `src/app/api/webhooks/` | Confirmación de pagos de Mercado Pago |
| `src/app/api/booking/create-preference/` | Precios, seña y consumo de créditos |
| `src/lib/credits/` | Saldo real de usuarios |
| `src/middleware.ts` | Único gate de auth para `/dashboard` y `/admin` |
| Cualquier archivo con `createAdminClient` | Usa `service_role`: saltea RLS por completo |

Estas zonas fallan **en silencio**: el build pasa, los tests pasan, y el agujero queda
abierto. La auditoría de este repo encontró un backdoor de escalación de privilegios
(`/upgrade`) que compilaba perfecto. Leer esos archivos para *entenderlos* está bien;
lo prohibido es delegar su modificación.

## Prerequisito

```bash
command -v gemini || npm install -g @google/gemini-cli
```

Si no está instalado, decíselo al usuario y pará — no intentes emular la delegación
haciendo el trabajo vos mismo en silencio.

## Mecanismo: archivos, no stdout

**Este es el punto donde la delegación se arruina.** Si Gemini escupe 500 líneas a
stdout, esas 500 líneas entran en tu contexto y las pagaste igual. El ahorro solo
se materializa si el resultado aterriza en un archivo.

```bash
# ✅ Bien: el resultado va a un archivo, vos leés selectivamente
gemini -p "$(cat /ruta/al/prompt.md)" > /tmp/resultado.md 2>&1
tail -5 /tmp/resultado.md    # confirmás que terminó
# recién ahora leés lo que necesitás, con offset/limit si es largo

# ❌ Mal: todo el output cae en tu contexto
gemini -p "resumime estos reportes"
```

Para tareas de escritura, pedile explícitamente a Gemini que edite los archivos y
reporte solo un resumen de qué tocó. Después revisás el `git diff`, no su narración.

## Flujo

1. **Verificá la regla de decisión.** Si no pasa, hacelo vos y decí por qué.
2. **Escribí el prompt en un archivo** del scratchpad. Debe ser autocontenido: Gemini
   no ve esta conversación. Incluí rutas absolutas, el formato de salida esperado y
   las restricciones.
3. **Ejecutá con salida redirigida a archivo.**
4. **Verificá mecánicamente.** Si tocó código: `npm run type-check && npm run lint && npm run build`.
   Si es análisis: leelo y evaluá si responde lo que pediste.
5. **Reportá al usuario qué delegaste, qué volvió y cómo lo verificaste.** Nunca
   presentes output de Gemini sin verificar como si fuera trabajo tuyo.

## Restricciones obligatorias en todo prompt de escritura

Copiá esto textual en cualquier delegación que modifique código:

```
Restricciones estrictas:
- Prohibido introducir `any`, `as any`, `@ts-expect-error` o `as never`.
  Si no podés tipar algo correctamente, dejalo como está y reportalo al final.
- No modifiques archivos fuera de la lista que te doy.
- No toques supabase/migrations/, src/middleware.ts, src/lib/credits/,
  ni nada bajo src/app/api/.
- Si algo no te queda claro, no adivines: dejalo sin tocar y reportalo.
```

La primera regla importa porque este repo ya arrastra ~169 escapes de tipos. Un
modelo que "arregla" tipos casteando a `any` empeora el problema mientras hace
pasar el `type-check`.

## Buenos candidatos en este proyecto

- Resumir/filtrar los reportes en `audit-reports/` (14.393 líneas)
- Detectar componentes sin importadores en `src/components/`
- Generar documentación a partir de código existente
- Generar fixtures y datos de prueba
- Limpieza de tipos en componentes de UI — **con** las restricciones de arriba y
  **fuera** de las zonas prohibidas

## Malos candidatos (hacelos vos)

- Debugging donde el síntoma está lejos de la causa
- Cualquier cosa que requiera cruzar varias migraciones para entender un invariante
- Fixes chicos y puntuales: el prompt cuesta más que el fix
- Code review de seguridad
