---
title: Plan de lanzamiento
tags: [elpotrero, plan]
tipo: plan
fuente: PLAN-LANZAMIENTO.md
actualizado: 2026-11-27
---

# Plan de lanzamiento

El plan completo, con el razonamiento de cada ítem, está en [[PLAN-LANZAMIENTO]] (13/09/2026). Esta nota es el **tablero**: cruza cada ítem con la evidencia que hay hoy en el repo.

> [!note] Cómo leer el estado
> ✅ el plan lo marcó hecho · 🟢 hay código que lo implementa (ruta, migración o commit) pero falta verificarlo · 👤 depende de vos o de un tercero · ❔ no encontré evidencia.
> Las casillas de `PLAN-LANZAMIENTO.md` quedaron como estaban el 13/09 y **no** reflejan los commits del 14/09 y del 27/11.

## Fase 0 — Trámites y decisiones

| # | Ítem | Estado |
| --- | --- | --- |
| 0.1 | Monotributo y CUIT | 👤 camino crítico |
| 0.2 | Paquete al abogado, más el acuerdo con complejos | 👤 camino crítico. El acuerdo v1 ya está en código |
| 0.3 | Correo de privacidad | 🟢 por variable de entorno (`LEGAL_PRIVACY_EMAIL`); falta definir el definitivo |
| 0.4 | Horario de atención | 🟢 por variable (`LEGAL_SUPPORT_HOURS`), con un valor por defecto de L a V de 9 a 17 h |
| 0.5 | Historial entre complejos | ❔ ver [[Obsidian/06 Decisiones/Decisiones#Abiertas\|Decisiones]] |
| 0.6 | Brevo o Resend | ❔ el código sigue con Resend |
| 0.7 | Un solo nombre comercial | 🟢 legales y código dicen El Potrero; [[AGENTS]] todavía dice ReservaYa |

## Fase 1 — Barato y urgente

| # | Ítem | Estado |
| --- | --- | --- |
| 1.1 | Huso horario en la cancelación | ✅ |
| 1.2 | WhatsApp fuera | ✅ en código · 👤 falta borrar `WHATSAPP_*` en Vercel |
| 1.3 | Links rotos del pie | ✅ |
| 1.4 | Precio por defecto de $15.000 | ✅ |
| 1.5 | Recordatorio que no enviaba | ✅ (aviso diario) |
| 1.6 | Región en `vercel.json` | ✅ `iad1` |
| 1.7 | Limpieza posterior a la `036` | ✅ |

## Fase 2 — Migraciones `037` y `038`

| # | Ítem | Estado |
| --- | --- | --- |
| 2.1 | `037`, bitácora de consentimientos | 🟢 |
| 2.2 | Dos casillas en el login | 🟢 `login-form.tsx` |
| 2.3 | Prueba escrita del lado del servidor | 🟢 `record-consent.ts` y callback |
| 2.4 | Interceptor de cuentas existentes | 🟢 `/consentimiento-transferencia` |
| 2.5 | `038`, vista de contactos y las dos fugas | 🟢 |
| 2.6 | Panel del complejo leyendo de la vista | 🟢 a verificar a ojo: el complejo ve nombre y teléfono, y no ve correo ni foto |

## Fase 3 — Botones obligatorios

| # | Ítem | Estado |
| --- | --- | --- |
| 3.1 | Botón de Arrepentimiento | 🟢 `/arrepentimiento`, `041` |
| 3.2 | Botón de Baja de Servicio | 🟢 `/baja-de-servicio` |
| 3.3 | Baja que anonimiza | 🟢 `040` |
| 3.4 | Declaración de mayoría de edad | ❔ |
| 3.5 | Reseñas: aviso, borrado y botón | 🟢 `039` |
| 3.6 | Job de purga | 🟢 `042` + `purge-chat` |
| 3.7 | Aviso a un subconjunto de usuarios | 🟢 `043` |
| 3.8 | Alta de complejo con acuerdo | 🟢 `047` · 👤 texto final del abogado |

## Fase 4 — Publicar

| # | Ítem | Estado |
| --- | --- | --- |
| 4.1 | Textos con versión y hash | 🟢 `048` + `load-legal-source.ts` |
| 4.2 | Art. 6 y leyenda AAIP en el alta | 🟢 `identity.ts` · 👤 validación del abogado |
| 4.3 | Identidad y contacto | 🟢 por variables · 👤 CUIT y domicilio |
| 4.4 | Registro Nacional por TAD | 👤 |
| 4.5 | Última pasada sobre los documentos | 👤 |

## Fase 5 — Después de publicar

| # | Ítem | Estado |
| --- | --- | --- |
| 5.1 | Log de acceso administrativo | 🟢 `044`, `audit-log.ts` |
| 5.2 | Reprogramación cableada | 🟢 `api/booking/reschedule` |
| 5.3 | `no_show` y motivo de cancelación | ❔ |
| 5.4 | Regla de las 6 h en el wizard | ❔ |
| 5.5 | Botones inertes del admin | 🟢 `044` |
| 5.6 | Correo a Brevo | ❔ depende de 0.6 |
| 5.7 | Mercado Pago como Split | 🟢 parcial: con OAuth la seña cae en la cuenta del complejo · 👤 consulta al contador |
| 5.8 | Los cinco documentos que faltan | 👤 |

## Reglas para que no vuelva a pasar

- **M1:** cada cláusula que afirma un comportamiento lleva un test que la nombra (`test/legal/`).
- **M2:** la tabla de normas se revalida en cada versión.
- **M3:** repaso trimestral del documento contra el código, con fecha en el calendario.
