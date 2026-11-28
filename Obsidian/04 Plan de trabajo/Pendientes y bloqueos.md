---
title: Pendientes y bloqueos
tags: [elpotrero, plan, pendientes]
tipo: pendientes
actualizado: 2026-11-27
---

# Pendientes y bloqueos

## Portón

Los **ocho bloqueantes** de [[PLAN-LANZAMIENTO#PORTÓN — los ocho bloqueantes]]. Mientras uno solo siga abierto, publicar los textos te deja peor que no publicarlos.

- [ ] Consentimiento expreso de transferencia, con casilla separada y prueba del lado del servidor. *Hay código; falta verificar*
- [ ] Botón de Arrepentimiento en el primer acceso, con constancia en 24 h. *Hay código; falta verificar que el correo llegue*
- [ ] Botón de Baja de Servicio, en la misma ubicación. *Hay código; falta verificar*
- [ ] Restringir lo que ve el complejo y cerrar las dos fugas. *Hay código; falta verificar desde las dos puntas*
- [ ] WhatsApp fuera del código **y de las variables de Vercel**. *Falta borrar las variables*
- [ ] Aceptación del acuerdo por los complejos en el alta. *Hay código; falta el texto final del abogado*
- [ ] CUIT de monotributo y domicilio
- [ ] Revisión final del abogado, más el correo de privacidad y el horario de atención definidos

## Verificación técnica pendiente

- [ ] Correr `type-check`, `lint`, `test` y `build` sobre `main` (`7c54f9e`).
- [ ] Ver qué migraciones están aplicadas en la base real, con `supabase migration list --db-url`.
- [ ] Prueba end-to-end de cobro contra el sandbox de Mercado Pago, que sigue pendiente desde la ronda 2.
- [ ] Probar `037`–`048` en una rama con preview y `seed.sql` antes de producción.
- [ ] Confirmar que los textos legales estén subidos al bucket y que el hash coincida.

## Decisiones que te esperan

Ver [[Obsidian/06 Decisiones/Decisiones#Abiertas|Decisiones abiertas]].

## Bloqueos

| Bloqueo | Depende de | Destraba |
| --- | --- | --- |
| Identidad en los documentos | CUIT (0.1) | 4.3 y 4.4 |
| Texto final del acuerdo y de los legales | Abogado (0.2) | 3.8, 4.2 y 4.5 |
| Publicar | Los ocho del portón | Fase 4 |
