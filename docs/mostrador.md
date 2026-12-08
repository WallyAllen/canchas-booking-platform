# Mostrador

El panel instalable está en `/dashboard/mostrador`. Los dueños administran el equipo y los productos. Los empleados entran desde su perfil con una cuenta previamente verificada y solo pueden cargar turnos, cobrar saldos del día y registrar ventas para los complejos que les dieron acceso.

## Activación en un entorno

1. Aplicá las migraciones del proyecto hasta `057_front_desk_push.sql` antes de publicar el código del panel.
2. Para habilitar avisos, ejecutá `npx web-push generate-vapid-keys` una vez por entorno. Guardá el resultado en `WEB_PUSH_PUBLIC_KEY` y `WEB_PUSH_PRIVATE_KEY` en el servidor. Configurá `WEB_PUSH_SUBJECT` con un contacto operativo en formato `mailto:`.
3. Generá un secreto aleatorio exclusivo y guardalo como `FRONT_DESK_PUSH_SECRET` en el servidor. En Supabase Vault, guardá el mismo valor como `front_desk_push_secret`. En `front_desk_push_url`, guardá la URL HTTPS completa de `/api/cron/front-desk-push` en ese entorno.
4. Instalá la app desde el navegador y activá los avisos en un dispositivo de prueba. Con el panel cerrado, confirmá una reserva de prueba y verificá que llegue el aviso. El job de Supabase busca envíos pendientes cada minuto. Para empleados, solo envía avisos de reservas confirmadas.

La instalación y los formularios funcionan con HTTPS o en localhost. El panel requiere conexión para consultar datos o registrar movimientos. Una venta carga un ingreso en Caja y baja el stock. Si el dueño anula la venta desde Caja, el inventario recupera las unidades.
