---
title: Auditorías
aliases: [Auditorias]
tags: [elpotrero, validacion, auditoria]
tipo: indice
actualizado: 2026-11-27
---

# Auditorías

> [!warning] Leelas con cuidado
> Gemini reporta como abiertos bugs que ya se arreglaron, y afirma que `tsc` y `lint` pasaron cuando no. Verificá cada hallazgo contra el código. Ver [[docs/ai-memory/gemini-exagera-hallazgos-de-auditoria]].

## Ronda 1

| Área | Informe |
| --- | --- |
| Seguridad | [[audit-reports/01-seguridad]] |
| Arquitectura | [[audit-reports/02-arquitectura]] |
| Negocio | [[audit-reports/03-negocio]] |
| UX y accesibilidad | [[audit-reports/04-ux-accesibilidad]] |
| Calidad de código | [[audit-reports/05-calidad-codigo]] |
| Resolución | [[audit-reports/06-reporte-resolucion]] · [[audit-reports/06-reporte-resolucion-final]] |
| Síntesis | [[audit-reports/sintesis-final]] |

## Ronda 2 (04/09/2026)

| Área | Informe |
| --- | --- |
| Seguridad | [[audit-reports/ronda-2/01-seguridad]] |
| Arquitectura | [[audit-reports/ronda-2/02-arquitectura]] |
| Negocio | [[audit-reports/ronda-2/03-negocio]] |
| UX y accesibilidad | [[audit-reports/ronda-2/04-ux-accesibilidad]] |
| Calidad de código | [[audit-reports/ronda-2/05-calidad-codigo]] |
| Síntesis | [[audit-reports/ronda-2/06-sintesis-final]] |

## Lo que la ronda 2 dejó abierto

- La prueba end-to-end de cobro contra el sandbox de Mercado Pago.
- Aplicar las migraciones `021`–`026` en la base real (no sé si se hizo).
- Tres decisiones de producto: la comisión, la moderación del alta de complejos y la reprogramación. La reprogramación ya se cableó después.
