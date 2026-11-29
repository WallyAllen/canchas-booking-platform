---
title: Caja y cobro en el lugar
aliases: [Caja, Cierre de caja]
tags: [elpotrero, funcionalidad, complejo, sensible]
tipo: funcionalidad
estado: propuesta
actualizado: 2026-11-27
---

# Caja y cobro en el lugar

## Qué hace

Para el **complejo**. Llevar la plata del día dentro del sistema:

- **Cobrar el saldo** cuando llega el equipo: total del turno menos la seña ya pagada. Medio: efectivo, transferencia, Mercado Pago o tarjeta.
- **Turnos manuales y fijos**: marcar cobrado o adeudado. Esto resuelve el bug B4, en el que las reservas manuales nunca pasan a `completed`.
- **Otros movimientos**: gastos (luz, árbitro, mantenimiento) y, más adelante, ventas del buffet.
- **Cierre de caja** diario: lo que dice el sistema contra lo que hay, por medio de pago, y quién cerró.
  > [!warning] Control que falta
  > La conciliación (032) solo detecta pagos de MP sin reserva. Nada detecta reservas paid sin pago de MP. Ese control va en el cierre de caja.
- **Resumen real** en el panel: seña cobrada online, saldo cobrado en el lugar y lo que falta cobrar hoy. Reemplaza los «Ingresos estimados» del bug B6.

## Dónde vive

| Pieza | Ruta o archivo |
| --- | --- |
| UI | Nueva sección `src/app/dashboard/caja/` y botón «Cobrar» en el calendario y en el listado de reservas |
| API o acción | Nuevas server actions |
| Migración | Tabla de movimientos de caja y tabla de cierres, con RLS por complejo |
| Tests | Integración: un complejo no ve la caja de otro; el saldo de un turno es total menos seña |

## Zonas sensibles

- **El Potrero no cobra ni custodia fondos.** La caja es un **registro** que lleva el complejo, no un medio de pago. El modelo de cobro del acuerdo B2B (`047`) no cambia. Conviene que el texto de la pantalla lo deje claro.
- **RLS por complejo** en todas las tablas nuevas, con la policy probada desde las dos puntas.
- Los movimientos no se borran: se anulan con otro movimiento, como cualquier registro contable.
- Ver [[Obsidian/02 Arquitectura/Zonas sensibles|Zonas sensibles]].

## ¿Lo promete algún texto legal?

No. Pero los datos que el complejo carga en la caja (nombres de clientes, montos) entran en la privacidad B2B pendiente (plan 5.8).

## Evidencia

Propuesta del 27/11/2026, sin código.
