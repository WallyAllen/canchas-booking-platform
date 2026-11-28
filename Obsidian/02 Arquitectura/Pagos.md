---
title: Pagos
tags: [elpotrero, arquitectura, pagos, mercadopago]
tipo: referencia
actualizado: 2026-11-27
---

# Pagos

> [!danger] Zona sensible
> Todo este flujo está en [[Obsidian/02 Arquitectura/Zonas sensibles|Zonas sensibles]].

## Vías de cobro de la seña

| Vía | Rutas y archivos | Notas |
| --- | --- | --- |
| Mercado Pago del complejo (OAuth) | `api/mercadopago/oauth/authorize` y `callback`, `src/lib/mercadopago/oauth.ts` | Migración `045`. Token cifrado con `MP_TOKEN_ENCRYPTION_KEY` |
| Checkout / QR | `api/booking/create-preference`, `components/booking/mp-qr-checkout.tsx` | Idempotency key por reserva |
| Transferencia bancaria | `api/booking/create-transfer`, `/booking/[courtId]/transfer` | Estado `awaiting_verification`. El complejo verifica el comprobante y se avisa por chat |
| Confirmación | `api/webhooks/mercadopago` | Falla cerrado sin `MP_WEBHOOK_SECRET`. Resucita la reserva o la encola |

## Ciclo de vida de la reserva

```mermaid
stateDiagram-v2
    [*] --> pending: crear reserva
    pending --> confirmed: webhook MP aprobado
    pending --> awaiting_verification: transferencia enviada
    awaiting_verification --> confirmed: complejo verifica
    awaiting_verification --> cancelled: complejo rechaza
    pending --> cancelled: cron, reserva abandonada (soft cancel)
    confirmed --> cancelled: cancelación
    confirmed --> completed: cron de auto-completado
```

> [!note] Verificar
> El diagrama sale de los nombres de las migraciones (`023`, `028`, `031`) y de los commits. No lo comparé contra el enum real de estados: confirmalo antes de usarlo como referencia.

## Conciliación

`/admin/reconciliation` y la migración `032` cruzan los pagos con las reservas. Hay test en `test/integration/reconciliation-actions.test.ts`.

## Pendiente

- La **prueba end-to-end de cobro contra el sandbox de Mercado Pago** sigue sin hacerse desde la auditoría ronda 2. Es la única confirmación real de que el cobro funciona.
