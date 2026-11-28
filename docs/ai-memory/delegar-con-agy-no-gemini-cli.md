---
name: delegar-con-agy-no-gemini-cli
description: "En esta máquina la delegación a Gemini se hace con `agy --print`, no con el binario `gemini` que asume el skill delegate."
metadata: 
  node_type: memory
  type: project
  originSessionId: e9af035f-858c-42f6-86bf-bab55fa5a8e2
  modified: 2026-09-05T19:58:07.879Z
---

El binario `gemini` no está instalado. El CLI que usa Felipe es `/Users/joakobrz/.local/bin/agy`
(wrapper multi-proveedor: expone `gemini-3.1-pro-high`, `gemini-3.8-flash-*`,
`claude-sonnet-4-6`, `gpt-oss-120b-medium`; `agy models` los lista).

Despacho no-interactivo que funciona:

```
agy --model gemini-3.1-pro-high --effort high --dangerously-skip-permissions \
    --print-timeout 25m -p "$(cat /ruta/prompt.md)" > /ruta/salida.log 2>&1
```

`--dangerously-skip-permissions` hace falta porque en `--print` los prompts de permiso
cuelgan el proceso. Acotá el riesgo en el prompt: solo-lectura y un único archivo de
escritura permitido, después verificá con `git status`.

**Why:** el skill `delegate` documenta `npm install -g @google/gemini-cli`, que acá no
aplica; seguir esa instrucción hace perder turnos buscando un binario inexistente.

**How to apply:** cuando toque delegar, andá directo a `agy -p`. No puedo escribir en las
pestañas de terminal del usuario (solo `read_terminal`), así que una sesión `agy`
interactiva que él haya abierto no es direccionable — hay que despachar un proceso propio.

Relacionado: [[gemini-exagera-hallazgos-de-auditoria]]
