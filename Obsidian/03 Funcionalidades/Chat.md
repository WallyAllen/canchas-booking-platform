---
title: Chat
tags: [elpotrero, funcionalidad, chat]
tipo: funcionalidad
estado: en-codigo
actualizado: 2026-11-27
---

# Chat

Chat entre el jugador y el complejo, con confirmaciones de lectura, indicador de escritura, separadores de fecha y adjuntos.

- **Jugador:** `components/chat/player-chat-modal.tsx`.
- **Complejo:** bandeja en `/dashboard/inbox`, con `admin-chat-thread.tsx`, `admin-message-list.tsx` y `admin-input-bar.tsx`. La cabecera muestra la próxima reserva del jugador.
- **Imágenes:** privadas, en Storage (migración `030`). Se usan para los comprobantes de transferencia.
- **Avisos automáticos:** cuando se verifica o se rechaza una transferencia.
- **Retención:** 12 meses, con el cron `/api/cron/purge-chat`.

> [!warning] Datos sensibles
> Los comprobantes bancarios pasan por el chat. Desde la migración `044`, el acceso de un admin a esos datos queda registrado en la auditoría.
