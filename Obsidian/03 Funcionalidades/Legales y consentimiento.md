---
title: Legales y consentimiento
tags: [elpotrero, funcionalidad, legal]
tipo: funcionalidad
estado: en-codigo
actualizado: 2026-11-27
---

# Legales y consentimiento

> [!important] La regla que gobierna todo
> **No se publica ningún texto legal hasta que el sistema haga lo que el texto dice.** Ver [[Obsidian/04 Plan de trabajo/Pendientes y bloqueos#Portón|el portón]].

## Qué está en código

| Pieza | Dónde |
| --- | --- |
| Registro de consentimientos (solo agregado) y trigger antifraude | Migración `037`, `lib/legal/record-consent.ts` |
| Casillas separadas (términos y transferencia internacional) | `components/auth/login-form.tsx` |
| Interceptor para cuentas existentes sin consentimiento | `middleware.ts` → `/consentimiento-transferencia` |
| Botón de Arrepentimiento | `/arrepentimiento`, migración `041` |
| Botón de Baja de Servicio | `/baja-de-servicio` y `/baja-de-servicio/confirmar` |
| Anonimización de la cuenta | Migración `040`, `lib/account/anonymize.ts` |
| Acuerdo B2B con los complejos | `/acuerdo-complejos`, migración `047` |
| Textos con versión y hash | Bucket privado `legal-documents` (migración `048`), `lib/legal/load-legal-source.ts` |
| Identidad del titular, art. 6 y leyenda AAIP | `lib/legal/identity.ts`, que lee variables de entorno |

## Textos legales

**No están en git.** La carpeta `legal/` es local. Se suben al bucket con `scripts/legal/upload-legal-docs.mjs`, que en Node 20 necesita `--experimental-websocket`. La app verifica el hash contra lo que guarda `user_consents.document_sha256`.

## Lo que falta y no es código

- CUIT de monotributo y domicilio. Mientras tanto, `identity.ts` muestra «en trámite».
- Revisión del abogado, incluida la transcripción literal de la leyenda AAIP.
- Inscripción de la base en el Registro Nacional por TAD.

Ver [[Obsidian/04 Plan de trabajo/Pendientes y bloqueos|Pendientes y bloqueos]].
