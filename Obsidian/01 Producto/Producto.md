---
title: Producto
tags: [elpotrero, producto, indice]
tipo: indice
actualizado: 2026-11-27
---

# Producto

## Qué es

Marketplace de reservas de canchas de fútbol 5 en La Plata, Argentina. El jugador busca un complejo, elige turno y paga una **seña online**. El complejo gestiona canchas, tarifas, grilla y reservas desde su panel.

- **Jugador:** busca por mapa o por lista, reserva, paga la seña, chatea con el complejo, cancela o reprograma y deja reseñas.
- **Complejo:** carga canchas, tarifas y ofertas, ve la grilla, verifica transferencias, responde reseñas y chats y conecta su Mercado Pago.
- **Plataforma:** modera, banea o suspende cuentas, concilia pagos y lleva la auditoría de acciones.

## Modelo de cobro

La seña entra **directo a la cuenta del complejo**: por Mercado Pago conectado con OAuth (incluye pago con QR) o por transferencia al CBU o alias del complejo. El Potrero no recauda ni custodia fondos, y por eso el complejo es quien devuelve. Esto lo regula el acuerdo B2B (migración `047`, ruta `/acuerdo-complejos`).

> [!question] Abierto
> La comisión de la plataforma todavía no está definida. Ver [[Obsidian/06 Decisiones/Decisiones#Abiertas|Decisiones abiertas]].

## Notas

- [[Obsidian/01 Producto/Reglas de negocio|Reglas de negocio]]: seña, cancelación, reprogramación y reseñas.
- [[Obsidian/01 Producto/Roles y paneles|Roles y paneles]]: `player`, `venue_admin` y `platform_admin`, y qué ve cada uno.

## Historia

El MVP se planificó el 24/08/2026 (`implementation_plan.md`, local y fuera de git) con créditos, WhatsApp y un modelo de anuncios. Las decisiones legales de septiembre eliminaron las tres cosas. Ver [[Obsidian/06 Decisiones/Decisiones|Decisiones]].
