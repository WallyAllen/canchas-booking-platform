---
title: Competencia AlquilaTuCancha
aliases: [ATC, AlquiláTuCancha, Competencia]
tags: [elpotrero, producto, competencia]
tipo: referencia
actualizado: 2026-11-27
---

# Competencia: AlquiláTuCancha

AlquiláTuCancha (ATC) es el rival real. No le vende reservas al complejo: le vende **el sistema para manejar el negocio**, y las reservas online vienen con eso. El Potrero hoy compite solo en la parte de reservas.

> [!warning] Fuentes de prensa, no de su sitio
> Lo de abajo sale de notas periodísticas que no tienen fecha clara. Los precios en particular pueden estar muy desactualizados. Antes de usar algo de esto para vender, chequealo en su sitio o pidiendo una demo.

## Qué ofrece ATC según la prensa

- Gestión del club **y del bar** desde el celular o la computadora, con reservas automáticas las 24 horas en la página del complejo. [Forbes Argentina](https://www.forbesargentina.com/negocios/crearon-una-app-alquilar-canchas-tienen-mas-350-clubes-200-mil-usuarios-pico-monaco-como-inversor-n36054/amp)
- Caja diaria con todos los movimientos, inventario y stock, estadísticas, gestión de clases y actividades, e integración con la API de WhatsApp. [InfoNegocios](https://infonegocios.info/enfoque/se-cansaron-de-llamar-a-cada-club-para-poder-alquilar-una-cancha-y-crearon-una-app-asi-es-alquilatucancha)
- Seña con tarjeta de crédito y comunicación de actividades del complejo. [iProfesional](https://www.iprofesional.com/actualidad/384679-asi-es-la-app-para-alquilar-cancha-en-la-que-invierte-pico-monaco)
- Escala: el título de la nota de Forbes habla de más de 350 clubes y 200 mil usuarios.
- Precio: abono mensual por cantidad de canchas. La nota de InfoNegocios cita $10.000 hasta 3 canchas y $18.000 hasta 6. Con la inflación, tomalo como referencia del **modelo**, no del monto.

## Dónde estamos frente a ATC

| Capacidad | ATC (según prensa) | El Potrero hoy | Dónde se resuelve |
| --- | --- | --- | --- |
| Reserva online con seña | Sí | Sí: MP por OAuth, QR y transferencia | Hecho |
| Grilla del complejo | Sí | Fija de 16 a 23 h, turnos de 1 h | [[Obsidian/03 Funcionalidades/Grilla configurable\|Grilla configurable]] |
| Turnos fijos | No lo dicen las notas | No | [[Obsidian/03 Funcionalidades/Turnos fijos\|Turnos fijos]] |
| Caja diaria | Sí | No | [[Obsidian/03 Funcionalidades/Caja y cobro en el lugar\|Caja]] |
| Bar y stock | Sí | No | Hoja de ruta 4.4 |
| Estadísticas | Sí | Tres métricas básicas | Hoja de ruta 3.5 |
| WhatsApp | Sí | Sacado a propósito hasta tener contrato | Hoja de ruta 4.5 |
| Clases y actividades | Sí | No | Hoja de ruta 4.7 |
| Chat jugador–complejo | No lo dicen las notas | Sí, con adjuntos | Hecho |
| Reseñas públicas | No lo dicen las notas | Sí | Hecho |
| Cumplimiento legal argentino | Sin datos | Botones de arrepentimiento y baja, consentimientos | Plan de lanzamiento |

## Cómo salir a competir

Las ideas de esta sección son **propuestas para decidir**, no decisiones.

- **Foco local.** La Plata primero, con atención en persona. ATC es grande; vos podés ir al complejo, cargarle la grilla y pasarle sus turnos fijos el mismo día.
- **Migración gratis.** Ofrecer pasar el cuaderno o la planilla del complejo al sistema sin costo. Es la fricción más grande para cambiar de herramienta.
- **Piloto con pocos complejos.** Dos o tres, con un período sin cargo a definir, a cambio de feedback semanal.
- **Precio simple.** Hace falta un número antes de la primera visita. Ver «Comisión de la plataforma» en [[Obsidian/06 Decisiones/Decisiones#Abiertas|Decisiones]].
- **La seña cae directo en la cuenta del complejo.** Ya es así por el acuerdo B2B. Conviene contarlo como ventaja, una vez que el contador confirme el encuadre (plan 5.7).

Relacionado: [[Obsidian/04 Plan de trabajo/Hoja de ruta de producto|Hoja de ruta de producto]] · [[Obsidian/01 Producto/Producto|Producto]]
