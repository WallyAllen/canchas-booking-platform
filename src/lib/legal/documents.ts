/**
 * Versión e integridad de los documentos legales que un usuario puede aceptar.
 *
 * El hash es el de `legal/*.md` tal como está hoy en el repo, no el de lo que
 * hoy se sirve en `/terminos` y `/privacidad` (esas rutas todavía muestran el
 * placeholder "Estamos terminando de redactar" — eso lo resuelve la fase 4).
 * Guardamos ya el hash del texto final para que, cuando esas páginas rendericen
 * el .md real, coincida con lo que quedó firmado en `user_consents`.
 *
 * Si el texto de un .md cambia, hay que:
 *   1. Recalcular con `shasum -a 256 legal/<archivo>.md`
 *   2. Subir el número de versión acá
 *   3. Volver a subir los archivos al bucket privado `legal-documents`:
 *      `node --experimental-websocket --env-file=.env.local scripts/legal/upload-legal-docs.mjs`
 * El texto se lee de Supabase Storage (load-legal-source.ts), que rechaza
 * cualquier archivo cuyo SHA-256 no coincida con el de acá.
 * `documents.test.ts` falla si el hash queda desincronizado del archivo local.
 */
export const LEGAL_DOCUMENTS = {
  terminos: {
    version: 'v1',
    sha256: '4edfcc45416325d64d37d29b6cef293608d942658219fb8b68af625985af317b',
    sourcePath: 'legal/tyc-el-potrero-jugadores-v1.md',
  },
  privacidad: {
    version: 'v1',
    sha256: '8d351b1003748726c3846ff9e584b51541a57fac61e4cfb924d846b60ffa163c',
    sourcePath: 'legal/privacidad-el-potrero-v1.md',
  },
  acuerdoComplejo: {
    version: 'v1',
    sha256: '088ff18995fa9e3353b9fdf35cce1064f9a484b415139bb62ab231b41e9dfb70',
    sourcePath: 'legal/acuerdo-complejos-v1.md',
  },
} as const

/**
 * El consentimiento de transferencia internacional (cláusula 5.4) vive dentro
 * de la Política de Privacidad: no tiene un documento propio, así que versiona
 * junto con ella.
 */
export const INTL_TRANSFER_DOCUMENT = LEGAL_DOCUMENTS.privacidad

/**
 * Texto literal que ve el usuario junto a cada casilla del login. Es el
 * `checkbox_text` que se guarda en `user_consents` — tiene que ser el mismo
 * string que se renderiza, porque es la prueba de qué leyó antes de aceptar.
 */
export const CONSENT_CHECKBOX_TEXT = {
  terminosYPrivacidad:
    'Acepto los Términos y Condiciones y la Política de Privacidad de El Potrero.',
  transferenciaInternacional:
    'Autorizo la transferencia internacional de mis datos personales a proveedores ' +
    'ubicados en Estados Unidos y Singapur, países que no cuentan con nivel adecuado ' +
    'de protección de datos según la legislación argentina.',
  mayoriaDeEdad: 'Declaro ser mayor de 18 años.',
} as const

/**
 * La declaración de mayoría de edad no es un documento versionable como los
 * Términos o la Privacidad — es una afirmación fija. `user_consents.kind =
 * 'mayoria_de_edad'` (037) igual exige `document_version`/`document_sha256`
 * NOT NULL, así que se versiona el propio texto de la casilla.
 */
export const AGE_DECLARATION_VERSION = 'v1'
