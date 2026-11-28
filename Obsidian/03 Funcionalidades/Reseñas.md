---
title: Reseñas
tags: [elpotrero, funcionalidad, reseñas]
tipo: funcionalidad
estado: en-codigo
actualizado: 2026-11-27
---

# Reseñas

- Solo puede reseñar quien tiene una **reserva completada** en ese complejo. El `venue_id` queda atado a la reserva real desde la migración `024`.
- El dueño responde con `review-reply-box.tsx`, pero **no puede reescribir** el `rating` ni el `comment` ajenos.
- El autor y el admin pueden borrar (migración `039`). Hay moderación en `/admin/moderation`.
- Las reseñas públicas (migración `046`) se ven sin login.
- Antes de publicar, se avisa que la reseña sale con nombre y foto.
- Al anonimizar una cuenta se vacían `comment` y `venue_response`, pero se conserva el `rating`, para que no se mueva el promedio del complejo.

Archivos: `components/venue/review-section.tsx`, `app/actions/reviews.ts` y `dashboard/reviews/`.
