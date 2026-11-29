---
title: App de mostrador
aliases: [App de escritorio, App para cancheros, PWA del panel]
tags: [elpotrero, funcionalidad, complejo]
tipo: funcionalidad
estado: propuesta
actualizado: 2026-11-27
---

# App de mostrador

## Qué hace

Para el **complejo**. Una app que el canchero instala en la PC del mostrador, que se conecta al servidor de El Potrero y trae todo lo que necesita para operar: calendario, turnos fijos, caja, clientes y avisos en vivo.

## Cómo construirla

La velocidad no depende del lenguaje: lo que tarda es la red y la base. Lo que importa es **no mantener dos interfaces** del mismo panel.

1. **Primero, el panel como PWA.** Manifest, service worker y push. Se instala en la PC y en el celular con el mismo código de `src/app/dashboard/`. Muchos cancheros manejan todo desde el celular, así que esto les sirve también a ellos.
2. **Después, Tauri, solo si hace falta.** Envuelve el mismo React en un ejecutable de unos 10 MB (Electron pesa más de 100). Por dentro es Rust, que ya está instalado en la máquina (`.rustup`, `.cargo`). Se justifica para lo que el navegador no puede hacer: imprimir tickets, arrancar con Windows, atajos de teclado o modo kiosco.

Escribirla desde cero en otro lenguaje (C#, Go o Rust nativo) duplica el panel y cada cambio se hace dos veces.

## Dónde vive

| Pieza | Ruta o archivo |
| --- | --- |
| UI | El mismo `src/app/dashboard/` |
| PWA | `manifest`, service worker y permisos de notificación, nuevos |
| Tauri | Proyecto aparte (`src-tauri/`) que apunta al panel publicado |
| Tests | Instalar en Windows y en Android, recibir un aviso con la app cerrada |

## Zonas sensibles

- **Ninguna clave privada en el ejecutable.** La app habla con Supabase con la clave pública y RLS, o con las API routes. Nunca con `SUPABASE_SERVICE_ROLE_KEY`: cualquiera la saca de un ejecutable.
- **Online primero.** Una caché sin conexión que acepta turnos y sincroniza después abre la puerta a la doble reserva: alguien reserva online mientras el mostrador estaba offline. Sin conexión, la app puede **mostrar** pero no **reservar**.
- El middleware sigue siendo el único portón de `/dashboard`. Ver [[Obsidian/02 Arquitectura/Zonas sensibles|Zonas sensibles]].

## ¿Lo promete algún texto legal?

No. Si se agregan notificaciones push, revisar si el proveedor de push entra en la tabla de proveedores de la política.

## Evidencia

Propuesta del 27/11/2026, sin código. Depende de [[Obsidian/03 Funcionalidades/Grilla configurable|Grilla configurable]], [[Obsidian/03 Funcionalidades/Turnos fijos|Turnos fijos]] y [[Obsidian/03 Funcionalidades/Caja y cobro en el lugar|Caja]]: sin ellas, la app no tiene más que el panel actual.
