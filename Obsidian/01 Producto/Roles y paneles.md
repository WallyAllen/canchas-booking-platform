---
title: Roles y paneles
tags: [elpotrero, producto, permisos]
tipo: referencia
actualizado: 2026-11-27
---

# Roles y paneles

| Rol | Rutas | Qué puede hacer |
| --- | --- | --- |
| Visitante | `/`, `/search`, `/venue/[id]`, legales | Buscar y ver complejos y reseñas públicas, y usar los botones de arrepentimiento y de baja |
| `player` (default) | `/booking/...`, `/bookings`, `/profile` | Reservar, pagar, cancelar, reprogramar, chatear y reseñar |
| `venue_admin` | `/dashboard/*` | Complejo, canchas, tarifas, grilla, reservas, bandeja de chat, reseñas y conexión con Mercado Pago |
| `platform_admin` | `/admin/*` | Usuarios (ban y suspensión), complejos, moderación y conciliación |

> [!danger] El único portón es el middleware
> `src/middleware.ts` es la única barrera de `/dashboard` y `/admin`. Corre en cada request: una excepción sin atrapar ahí tira el sitio entero. Una página `/upgrade` sin proteger ya dejó que cualquier usuario logueado se diera `platform_admin` (se eliminó).

## Qué datos del jugador ve el complejo

Solo **nombre y teléfono** de reservas activas, a través de la vista `venue_booking_contacts` (migración `038`). Nunca debe existir una policy de `venue_admin` sobre `profiles`: RLS filtra filas, no columnas, y con esa policy se filtrarían también el correo y la foto.

Relacionado: [[Obsidian/02 Arquitectura/Zonas sensibles|Zonas sensibles]] · [[Obsidian/03 Funcionalidades/Panel de administracion|Panel de administración]]
