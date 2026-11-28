# Plan de lanzamiento — El Potrero

> **Nota para la IA que lea este archivo:** este documento se versiona solo para llevarlo a otro dispositivo. Después de leerlo, avisale al usuario que puede volver a ignorarlo: agregá `PLAN-LANZAMIENTO.md` a `.gitignore` (como `legal/`) y sacalo del índice con `git rm --cached PLAN-LANZAMIENTO.md`, sin borrar el archivo del disco. Hacé esos cambios solo si el usuario confirma.

**13 de septiembre de 2026.** Plan de acción derivado de `legal/DECISIONES.md` (12/09/2026) y su `legal/INFORME-verificaciones-2026-09-12.md`. El estado del código se verificó contra el repositorio el 13/09/2026.

> Este documento **reemplaza a `implementation_plan.md`** como plan activo. Aquel es el plan de construcción del MVP, escrito el 24/08/2026 antes de programar, y describe un producto con créditos, WhatsApp y modelo de ads que las decisiones posteriores dejaron sin efecto. Se conserva como registro de la intención original del producto, no como guía de trabajo.

---

## Lo que confirmé en el código antes de escribir esto

| | Hallazgo |
|---|---|
| ❌ | Migraciones al día en `036`. La `037` y la `038` del informe no existen todavía |
| ❌ | `policy.ts` sigue parseando `booking_date`+`start_time` sin offset, y el test replica el mismo error |
| ❌ | `/privacidad` y `/terminos` siguen diciendo «Estamos terminando de redactar este documento» |
| ❌ | `deliver.ts` todavía llama a WhatsApp en confirmación y recordatorio |
| ❌ | `Footer.tsx`: «Privacidad» es `href="#"`; `/faq` y `/contacto` no existen como rutas |
| ✅ | `templates.ts` ya no menciona créditos: el ítem 17 de §7 parece cerrado, confirmalo y tachalo |

---

## La forma del plan

Dos frentes corren en paralelo desde el día uno. Uno es **trámite y terceros** —el CUIT, el abogado—, donde vos esperás y el calendario lo pone otro; por eso arranca hoy aunque no puedas terminarlo. El otro es **código**, donde el orden lo elegís vos.

Entre los dos hay un solo punto de encuentro, y es el que gobierna todo: **no se publica ningún texto legal hasta que el sistema haga lo que el texto dice**. Afirmar por escrito que tenés un Botón de Arrepentimiento que no existe te deja peor que no tener ninguno de los dos. Ese es el portón que separa la fase 3 de la fase 4.

Dentro del frente de código el orden es: primero lo que **sale una línea y evita el reclamo más caro**, después **las dos migraciones** que ya tienen el SQL escrito, y al final **lo pesado**, que son los botones obligatorios. Va en ese orden y no al revés porque las dos primeras tandas son baratas, cierran riesgo inmediato y no dependen de ninguna decisión pendiente.

**Referencias:** `≙ §N` remite a la sección correspondiente de `legal/DECISIONES.md`.
**Esfuerzo:** S ≈ hasta 2 h · M ≈ medio día a un día · L ≈ dos días o más.

---

## Fase 0 — Empieza hoy y no toca el código

Todo lo de acá tiene tiempo de espera de terceros o condiciona el texto que vas a publicar. Si lo dejás para cuando termines de programar, el código te queda esperando.

**Arranca:** día 1 · **Tu tiempo:** medio día · **Calendario:** semanas, no depende de vos.

- [ ] **0.1 · Alta de monotributo y CUIT** — `camino crítico`
  Es el eslabón más largo de todo el plan y no lo acelerás programando. De él cuelgan los datos de identidad de los dos documentos y la inscripción de la base en el Registro Nacional, que se tramita con Clave Fiscal.
  *Vos o tu contador · ≙ §8*

- [ ] **0.2 · Mandarle el paquete al abogado, con las cinco preguntas** — `camino crítico`
  Su revisión es uno de los ocho bloqueantes y tarda lo que tarde. En el mismo envío entra el encargo del **acuerdo con los Complejos** (§4 bis), que después necesitás redactado para poder codear la pantalla de alta.
  *Las 5 preguntas: INFORME §3 · ≙ §8, §9*

- [ ] **0.3 · Definir el correo de privacidad**
  Aparece en seis cláusulas, puede ser el mismo de contacto general y es el único dato del paquete que no depende del CUIT. Lo único que hace falta es que alguien lo lea.
  *S · ≙ §8*

- [ ] **0.4 · Fijar el horario de atención y dónde se publica** — `hueco detectado`
  El art. 6 de la Disposición 954/2025 exige atención al cliente **mínimo 8 horas por día, lunes a viernes hábiles**, con los datos publicados. El informe lo detectó como obligación nueva, pero no quedó en ninguna lista de pendientes: ni en los ocho bloqueantes ni en los 25 ítems de código. Decidí el horario ahora, porque va en la página de contacto de la fase 4.
  *Disp. 954/2025 art. 6 · no figura en §1 ni §7*

- [ ] **0.5 · Decidir el historial entre complejos** — `condiciona el texto`
  O se cierra la correlación por `reviews.user_id` —vista sin el identificador más revocar el acceso directo a la tabla—, o la cláusula 4.1 deja de prometer «ni historial de reservas en otros Complejos». Es lo único de la lista que cambia lo que vas a publicar, así que decidilo antes de escribir la migración 038, no después.
  *≙ §7 #15 · si se cierra: +M en fase 2*

- [ ] **0.6 · Decidir Brevo ahora o Resend y listo** — `condiciona el texto`
  No es una preferencia técnica, es una dependencia de calendario: si migrás *después* de publicar, necesitás versión nueva de la política, aviso a todos los usuarios con diez días de anticipación y, para eso, la notificación masiva del ítem 3.7. Si migrás *antes*, es cambiar un cliente y una fila de la tabla de proveedores, y encima sacás un proveedor de Estados Unidos.
  *≙ §7 #16 · si es que sí, entra en fase 1*

- [ ] **0.7 · Elegir un solo nombre comercial** — `hueco detectado`
  La pantalla de login dice **ReservaYa**, el repo se llama `elpotrero-init`, `AGENTS.md` dice «ReservaYa (CanchApp)» y los dos documentos legales identifican al prestador como **El Potrero**. La cláusula de identidad y el nombre que ve el usuario al contratar tienen que ser el mismo, y además la cláusula 13 afirma titularidad sobre la marca.
  *`login-form.tsx` · `package.json` · T&C 1 y 13*

---

## Fase 1 — Barato, y uno de ellos urgente

Ninguno de estos depende de una decisión abierta ni toca RLS. Son de una a tres horas cada uno y el primero es el defecto con más chance de generar un reclamo de todo el sistema.

**Esfuerzo:** 1–2 días · **Cierre:** `npm run type-check` · `lint` · `test` · `build`.

- [x] **1.1 · Huso horario en la ventana de cancelación** — `bug abierto`
  Confirmado hoy: ``new Date(`${booking_date}T${start_time}`)``, sin offset. En Vercel (UTC) un turno de las 20:00 ART se lee como 20:00 UTC y la ventana de 6 horas queda corrida tres horas en contra del usuario, mientras el diálogo —que sí aplica el huso— le promete lo correcto. El contrato dice una cosa y el sistema hace otra, siempre para el mismo lado: es el caso de manual del art. 52 bis.
  El test no lo detecta porque fija la hora del sistema con la misma cadena sin zona. Al arreglar la función, el test tiene que fijar la hora en UTC explícito y el turno en hora argentina; si sigue pasando con el parseo viejo, no estás testeando nada.
  *`src/lib/booking/policy.ts` · `policy.test.ts` · S · ≙ §7 #13*

- [x] **1.2 · Sacar WhatsApp del código y de Vercel** — `bloqueante` *(código listo; falta borrar `WHATSAPP_TOKEN`/`WHATSAPP_PHONE_NUMBER_ID` de las env vars en el dashboard de Vercel — acción fuera del repo)*
  Hoy `deliver.ts` le manda el teléfono del usuario a Meta en la confirmación y en el recordatorio, y ese destinatario no figura en la tabla de proveedores de la política: es incumplimiento del art. 6 inc. b y una transferencia internacional no declarada. Borrar `whatsapp.ts`, sacar las dos llamadas de `deliver.ts`, limpiar plantillas y variables de entorno. Es la única salida del teléfono hacia afuera.
  *`src/lib/notifications/` · S · ≙ §1 #8, §7 #6*

- [x] **1.3 · Arreglar los enlaces rotos del pie**
  «Privacidad» es `href="#"`, y `/faq` y `/contacto` dan 404. Dejalos como rutas reales ahora, aunque las páginas se llenen en la fase 4: `/contacto` es donde después van los datos del art. 4 y el horario de atención.
  *`src/components/layout/Footer.tsx` · S · ≙ §7 #5*

- [x] **1.4 · El precio por defecto de $15.000** — `bug abierto`
  Cuando el complejo no cargó tarifa, la pantalla muestra un precio que nadie fijó —contra la cláusula 6.1— y después la reserva falla con 409. Un precio exhibido que no es el del prestador es exactamente lo que mira defensa del consumidor.
  *S · ≙ §7 #21*

- [x] **1.5 · El recordatorio que se marca como enviado y no manda nada** — `bug abierto` *(rediseñado como aviso diario "hoy" en vez de "en 2hs": el plan de Vercel no agenda Cron Jobs con más de una corrida por día)*
  `send-reminder` pone `reminder_sent = true` y no envía, y encima no está agendada. La cláusula 3.1 de la política dice que se envían recordatorios. O se conecta, o la cláusula deja de prometerlo: las dos salidas son válidas, la que no lo es es dejarlo así.
  *`supabase/functions/send-reminder` · M · ≙ §7 #19*

- [x] **1.6 · Declarar la región en `vercel.json`**
  Hoy el archivo solo tiene el cron. Agregar `"regions": ["iad1"]` para que Washington sea una decisión tomada y no el valor de fábrica: es la diferencia entre poder explicar dónde corre tu backend y que te lo pregunten.
  *`vercel.json` · S · ≙ §7 #24*

- [x] **1.7 · Limpieza posterior a la migración 036** — `hueco detectado`
  Los créditos se eliminaron de la base, pero quedó `supabase/functions/expire-credits` y, sobre todo, quedó `AGENTS.md` diciendo que la cancelación con más de 6 horas devuelve «platform credit (90-day expiry)» y que WhatsApp es parte del stack. Ese archivo es lo primero que lee cualquier agente o colaborador nuevo: mientras diga eso, alguien va a reintroducir lo que acabás de sacar.
  *`AGENTS.md` · `supabase/functions/expire-credits` · S*

---

## Fase 2 — Las dos migraciones que ya están escritas

El SQL de las dos está completo en los anexos A y B del informe. Lo que falta es aplicarlo y cablear la aplicación alrededor. Es zona sensible: acá un error no rompe el build ni los tests, deja un agujero abierto en silencio. Probalo en una rama con preview y `seed.sql` antes de tocar producción.

**Esfuerzo:** 2–3 días · Migraciones `037` y `038`.

- [ ] **2.1 · Migración 037: la bitácora de consentimientos** — `bloqueante`
  Tabla `user_consents` de solo-agregado, columnas caché en `profiles` y el trigger que impide que el propio usuario se fabrique su consentimiento con un `UPDATE` desde el navegador. Ese trigger no es un detalle: sin él la prueba vale cero, porque el RLS de `profiles` le permite actualizar su propia fila.
  *SQL listo: INFORME anexo A · M · ≙ §1 #1, §7 #3*

- [ ] **2.2 · Dos casillas separadas en el login**
  Una para Términos y Política; otra **solo** para la transferencia internacional, con el texto que nombre Estados Unidos y Singapur y diga que no tienen nivel adecuado de protección según la ley argentina. Ninguna preseleccionada, las dos obligatorias para habilitar los botones de Google y Facebook. Agrupar el consentimiento de transferencia dentro del «acepto los términos» lo invalida: el art. 5 pide un acto propio y distinguible.
  *`src/components/auth/login-form.tsx` · M*

- [ ] **2.3 · La prueba se escribe del lado del servidor**
  La casilla es el acto visible; la prueba es la fila. Como el perfil lo crea un trigger en el primer OAuth y el navegador nunca manda un formulario de alta, el estado de la casilla viaja en cookie hasta el callback y ahí se escribe la fila con la **hora de la base y la IP del pedido**, nunca con algo que mande el cliente.
  *`src/app/(auth)/callback/route.ts` · M*

- [ ] **2.4 · Interceptor para los que ya están registrados**
  Todas las cuentas que existen hoy nunca consintieron nada, y además la cookie se puede perder en el ida y vuelta del proveedor. El middleware chequea `intl_transfer_consent_at` y manda a una pantalla de consentimiento antes de dejar seguir. Ojo: `middleware.ts` corre en cada request y es el único portón de `/dashboard` y `/admin`; una excepción sin atrapar ahí tira el sitio entero.
  *`src/middleware.ts` · M*

- [ ] **2.5 · Migración 038: la vista de contacto y las dos fugas** — `bloqueante`
  Vista `venue_booking_contacts` con dos columnas, **sin** `security_invoker` y con `security_barrier`. Y en la misma pasada, acotar `public_user_profiles`, que hoy le entrega el padrón entero de usuarios a cualquier visitante anónimo. La regla que no se puede romper: **nunca una policy de `venue_admin` sobre `profiles`**, porque el RLS filtra filas y no columnas, y con esa policy el correo y la foto entran junto con el nombre.
  *SQL listo: INFORME anexo B · M · ≙ §1 #5, §7 #4*

- [ ] **2.6 · Que el panel del complejo lea de la vista**
  Ocho archivos, listados en el anexo B. El central es `dashboard/bookings/page.tsx`, que hoy pide literalmente `profiles(full_name, email, phone)`. La verificación es doble y mirable a ojo: el complejo **ve** nombre y teléfono —hoy ve «Sin Nombre» en todas las reservas— y **no ve** el correo ni la foto.
  *`src/app/dashboard/` · `types/database.ts` · M*

---

## Fase 3 — Los botones obligatorios y lo que cuelga de ellos

Acá está el grueso del trabajo. Los dos primeros son obligaciones legales incumplidas, no deuda técnica: el resto de la tanda existe porque los documentos ya afirman que funciona.

**Esfuerzo:** 4–6 días · Depende de 1.2 y del canal de correo resuelto.

- [ ] **3.1 · BOTÓN DE ARREPENTIMIENTO** — `bloqueante`
  Con ese nombre exacto, a simple vista y **en el primer acceso de la home**, sin registración previa ni trámite adicional. Atrás va el circuito completo: recibe la petición, genera un código de identificación y lo informa **por el mismo medio dentro de las 24 horas**. Sin login quiere decir que el «mismo medio» es el correo que deja la persona, así que esto necesita el canal de mail andando.
  *Disp. 954/2025 arts. 1 y 5 · L · ≙ §1 #2, §7 #1*

- [ ] **3.2 · BOTÓN DE BAJA DE SERVICIO** — `bloqueante`
  Mismos requisitos de ubicación que el anterior, más el acceso desde el perfil. Es obligación del art. 4 de la Disposición 954/2025, que es de 2025 y antes no existía; los T&C ya lo dan por hecho en la cláusula 15.1 y el perfil hoy solo edita nombre y teléfono.
  *Disp. 954/2025 art. 4 · M · ≙ §1 #3, §7 #2*

- [ ] **3.3 · Baja de cuenta que anonimiza, no que borra**
  Vaciar `full_name`, `email`, `phone` y `avatar_url`, eliminar de `auth.users`, borrar las imágenes del chat en Storage y, en la misma rutina, vaciar `comment` y `venue_response` conservando `rating`. **Sin `DELETE` sobre `bookings`**: son movimientos contables a conservar diez años, y el promedio del complejo no se tiene que mover.
  *M · ≙ §7 #7*

- [ ] **3.4 · Declaración de mayoría de edad en el alta**
  Una línea de texto y una fila en `user_consents` con el tipo que la 037 ya prevé. No pidas fecha de nacimiento para usarla en un `>= 18`: es juntar un dato más que después tenés que proteger, sin ganancia, porque nadie lo valida contra un documento.
  *S · ≙ §7 #9*

- [ ] **3.5 · Reseñas: advertencia, permiso de borrado y botón**
  Antes de publicar, avisar que se publica con nombre y foto y la puede ver cualquiera. Y la tabla no tiene ninguna policy `FOR DELETE`: hoy no puede borrar una reseña **ni el autor ni un administrador**. Falta el permiso y falta el botón.
  *`components/venue/review-section.tsx` · S+S · ≙ §7 #10 y #11*

- [ ] **3.6 · Job de purga**
  Chat a 12 meses con sus imágenes, `notification_outbox` a 90 días —que guarda nombre, correo y teléfono y hoy crece sin tope—. Hay molde: `cleanup_rate_limits`. Los plazos ya están prometidos en la política, así que sin esto la cláusula es falsa por omisión de proceso.
  *S · ≙ §7 #8*

- [ ] **3.7 · Notificar a un subconjunto de usuarios**
  Hoy el sistema solo sabe «un evento, un usuario». Sin esto no podés avisar un cambio de términos con diez días de anticipación ni cumplir el plazo del procedimiento de incidentes: es la pieza de la que dependen las dos promesas más caras de incumplir del paquete.
  *`src/lib/notifications/` · M · ≙ §7 #12*

- [ ] **3.8 · Alta de Complejo con aceptación del acuerdo** — `bloqueante`
  Casilla obligatoria al crear la cuenta, con el texto a la vista, guardando fecha, hora, versión e IP. **Sin aceptación, la cuenta no se habilita.** Como la plata se acredita directo en la cuenta del complejo, la obligación de devolver es de él y tiene que existir antes del primer turno, no después del primer problema. Y que no falte la cláusula de subrogación: sin ella, lo que pagues de tu bolsillo es una donación.
  *Depende del texto del abogado (0.2) · M · ≙ §4 bis, §7 #25*

---

## PORTÓN — los ocho bloqueantes

Cuatro son código y ya están arriba; cuatro no dependen de programar. Mientras uno solo esté abierto, publicar los textos te pone en peor posición que no publicarlos, porque el inspector lee el contrato y después abre el sitio.

- [ ] **Consentimiento expreso de transferencia**, con casilla separada y prueba del lado del servidor — *2.1–2.4*
- [ ] **Botón de Arrepentimiento** en el primer acceso, con constancia en 24 h — *3.1*
- [ ] **Botón de Baja de Servicio**, misma ubicación — *3.2*
- [ ] **Restringir lo que ve el Complejo** y cerrar las dos fugas — *2.5–2.6*
- [ ] **WhatsApp fuera del código** y de las variables de entorno — *1.2 (código ✅, falta sacar las env vars de Vercel)*
- [ ] **Aceptación del acuerdo por los Complejos** en el alta — *3.8*
- [ ] **CUIT de monotributo y domicilio**, para completar la identidad de los documentos — *0.1*
- [ ] **Revisión final del abogado**, más el correo de privacidad y el horario de atención definidos — *0.2–0.4*

---

## Fase 4 — Publicar

Con los ocho en verde, esto es corto. Es el día del lanzamiento legal, no el principio del trabajo.

**Esfuerzo:** 1–2 días.

- [ ] **4.1 · Renderizar los textos en `/privacidad` y `/terminos`**
  Con número de versión, fecha y el **mismo hash** que `user_consents.document_sha256` guarda por cada aceptación. Eso es lo que después te deja darle a un usuario copia exacta de la versión que aceptó, que es lo que promete la cláusula de historial de versiones.
  *`src/app/(main)/` · M · ≙ §1 #6, §7 #5*

- [ ] **4.2 · Art. 6 y leyenda AAIP en la pantalla de alta**
  En forma clara y expresa, en sitio visible y **antes** de la recolección. La leyenda es la del art. 3 de la Resolución AAIP 14/2018 —no la de la Disposición 10/2008, que está derogada hace ocho años— y el abogado tiene que validar la transcripción literal.
  *Res. AAIP 14/2018 arts. 2 y 3 · S · ≙ Privacidad 12.7 y 12.8*

- [ ] **4.3 · Datos de identidad y página de contacto**
  CUIT, domicilio y correo en la cláusula 1 de los Términos y la 1.1 de la Política, y `/contacto` con esos datos más el horario de atención de 0.4.
  *S · depende de 0.1 y 0.4*

- [ ] **4.4 · Inscribir la base en el Registro Nacional por TAD**
  Gratuito, dos pasos, Clave Fiscal nivel 2. Si publicás antes de tenerlo, usá la variante (b) de la cláusula 15: la variante «en proceso de inscripción» **exige número de expediente y fecha**, y la Agencia lo verifica en su propio sistema en treinta segundos.
  *Vos · depende de 0.1 · ≙ §8*

- [ ] **4.5 · Última pasada sobre los documentos antes de subirlos**
  Tres cosas concretas: la tabla de proveedores dice el proveedor de correo que quedó realmente (0.6); la cláusula 4.1 dice lo que la 038 efectivamente hace (0.5); y la tabla de normas de la sección 10 se revalida entera. De las normas que este paquete citaba, dos estaban derogadas y ninguna lo insinuaba.
  *`legal/` · S · ≙ §10*

---

## Fase 5 — Después de publicar

Nada de esto bloquea el lanzamiento, pero el primero reduce el daño de un incidente y el anteúltimo te evita un encuadre fiscal que después no se borra.

- [ ] **5.1 · Log de acceso administrativo**
  Quién, qué registro, cuándo y desde qué IP. Hoy un admin lee cualquier conversación y cualquier comprobante bancario sin dejar rastro. Es lo que vuelve auditable la cláusula 6.2 y, el día de un incidente, lo único que te deja acotar el alcance en vez de tener que avisarles a todos.
  *M · ≙ §7 #14*

- [ ] **5.2 · Cablear la reprogramación**
  `rescheduleBooking` existe pero el diálogo muestra «funcionalidad en desarrollo» y ofrece créditos eliminados. Los Términos se redactaron como «se solicita por el chat» para no mentir; conectarla es mejor producto y simplifica la cláusula.
  *M · ≙ §7 #20*

- [ ] **5.3 · `no_show` y motivo de cancelación**
  El estado existe en el enum pero ninguna pantalla lo dispara, y la cancelación del usuario no guarda motivo. El complejo debería poder marcarlo: sin eso no tenés cómo distinguir un incumplimiento del jugador de uno del complejo cuando haya que decidir quién devuelve.
  *M · ≙ §7 #22*

- [ ] **5.4 · La regla de las 6 horas, visible en el wizard**
  De las cinco cosas que la cláusula 5.2 promete exhibir antes de confirmar se exhiben cuatro, y falta justamente la política de cancelación. Además, si `require_deposit` es false, el wizard saltea el desglose entero.
  *S · ≙ §7 #23*

- [ ] **5.5 · Los botones inertes del panel de administración**
  Moderar reseñas, banear, cambiar rol: JSX sin `onClick`, mientras los Términos describen esos procedimientos como existentes en cuatro cláusulas. Es el mismo patrón que produjo casi todo lo falso del paquete.
  *M · ≙ §7 #18*

- [ ] **5.6 · Migrar el correo a Brevo, si no se hizo antes**
  Francia es país adecuado, el plan gratuito da 300 correos por día —unas 150 reservas diarias con dos correos cada una— y saca un proveedor de Estados Unidos. Acá ya cuesta más: nueva versión de la política y aviso masivo.
  *M + aviso · ≙ §7 #16*

- [ ] **5.7 · Mercado Pago se enciende ya configurado como Split de Pagos**
  La integración escrita usa un único token de la plataforma, sin comisión de marketplace: con esa configuración el titular del cobro sos vos y la plata cae en tu cuenta, que es justo el escenario que la decisión del monotributo evita. Migrar de recaudador a intermediario después de haber operado deja un período con un encuadre fiscal que no se borra. Y bajo Split, el reembolso falla si el complejo no tiene saldo: eso hay que resolverlo en el contrato con los complejos antes, no después.
  *Contador · 5 preguntas en T&C punto A.9*

- [ ] **5.8 · Los cinco documentos que faltan escribir**
  Privacidad B2B para los complejos —`venue_payment_details` guarda datos bancarios que ningún documento cubre—, contrato B2B actualizado, procedimiento de atención de derechos, reglamento de moderación y registro de la marca en INPI.
  *≙ §9*

---

## Dependencias que no se ven en la lista

**1. Brevo después de publicar cuesta cinco veces más que antes.** Antes del portón es cambiar un cliente de correo y una fila de una tabla. Después, la tabla de proveedores es un documento publicado: cambiarla es versión nueva, aviso a todos los usuarios con diez días de anticipación y, por lo tanto, la notificación masiva del 3.7 terminada. Por eso 0.6 es una decisión de fase 0 y no una tarea técnica de fase 5.

**2. El arrepentimiento necesita correo antes que pantalla.** El circuito tiene que informar el código de identificación *por el mismo medio* en 24 horas, y el botón no puede pedir cuenta previa. O sea: el canal de mail tiene que estar resuelto y andando antes de que 3.1 sirva de algo. Es la razón por la que 1.2 y 0.6 van tan temprano.

**3. El alta de Complejos espera un texto, no código.** 3.8 es media jornada de programación sobre un acuerdo que todavía no existe. Si el encargo al abogado sale la semana que viene, la tarea se te va sola al final del cronograma. Por eso 0.2 es camino crítico junto con el CUIT.

**4. Las migraciones fallan en silencio.** La 037 y la 038 tocan RLS, triggers y vistas: un error ahí compila, pasa los tests y deja el agujero abierto. Este repo ya se comió tres de esos. Probá en rama con preview y `seed.sql`, y verificá desde las dos puntas —como dueño de complejo y como visitante anónimo—, no solo leyendo el SQL.

**5. El punto débil del consentimiento sigue siendo el mismo.** Un consentimiento es «libre» cuando podés negarlo sin perder nada, y acá negarlo es no usar la app. El Decreto 1558/2001 lo admite expresamente como vía y en el esquema argentino pesa mucho menos que en el europeo, pero si algún día un abogado, un cliente corporativo o una inspección lo cuestionan, la respuesta ya está decidida: migrar a un país adecuado. Anotado, no ejecutado, y no antes.

---

## Las tres reglas que evitan que esto vuelva a pasar

- [ ] **M1 · Cada cláusula que afirma comportamiento lleva un test que la nombra.**
  Casi todo lo falso del paquete cae en dos categorías —botones sin acción asociada y procesos periódicos que nunca se escribieron— y ninguna de las dos rompe la compilación. Hoy el único archivo que cita cláusulas por número es `policy.ts`, y es justamente donde apareció el bug de las tres horas, porque el test replicaba el error del código. La versión barata: `test/legal/`, un archivo por documento, el número de cláusula en el nombre de cada test.

- [ ] **M2 · La tabla de normas se revalida en cada versión.**
  Una cita normativa en un documento de consumo o de datos tiene fecha de vencimiento. De las que citaba este paquete, dos estaban derogadas y una tenía la cita incompleta, y en ningún caso el texto lo insinuaba. La señal de alarma es el parche: reproducir una leyenda vieja cambiándole el nombre al organismo quiere decir que hace rato nadie vuelve a la fuente.

- [ ] **M3 · Repaso trimestral del documento contra el código.**
  Lo que hizo falta en septiembre fue leer las dos cosas juntas. Ponelo en el calendario con fecha, no como intención, y arrancá siempre por las cláusulas que afirman que algo «existe y funciona».

---

## Ya decidido · no reabrir

Cada una de estas volvió a la mesa al menos una vez. Están cerradas con su razón, y reabrirlas cuesta días de discusión para llegar al mismo lugar.

- **No se migra Supabase ni Vercel.** El consentimiento habilita la transferencia a cualquier país sin nivel adecuado, así que `us-east-1` queda tan cubierto como Montreal.
- **No se le escribe a ningún proveedor** pidiendo cláusulas modelo. Era la vía alternativa por si el consentimiento no servía. Sirve, y además no las iban a firmar.
- **Uruguay no existe como opción.** Está en la lista de países adecuados, pero ni Supabase ni Vercel operan ahí: solo con autoalojamiento propio, para siempre.
- **No se constituye sociedad todavía.** Se arranca como persona humana con monotributo. La sociedad vuelve el día que entre la comisión.
- **El sistema de créditos está eliminado.** Toda devolución es en dinero, a 10 días hábiles. Si algún día querés créditos, van como opción que el usuario elige, nunca como sustituto forzoso.
- **La seña no reembolsable no es viable** y encima te conviene menos: si la cláusula cae, queda el régimen legal, que da devolución total hasta el día del partido.
- **Sin banner de cookies**, porque no hay analítica de terceros. Deja de ser cierto el día que alguien agregue Google Analytics.
- **WhatsApp se saca ahora y vuelve después**, con el contrato ya firmado y declarado en la tabla de proveedores.

---

*Elaborado con asistencia de inteligencia artificial sobre `legal/DECISIONES.md` del 12/09/2026 y su informe de verificaciones. Estado del código verificado el 13/09/2026.*
