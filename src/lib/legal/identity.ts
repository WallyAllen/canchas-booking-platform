import { LEGAL_DOCUMENTS } from './documents'

/**
 * Datos de identidad y contacto del titular de la Plataforma (Cláusula 1 de
 * Términos, Cláusula 1.1 de Privacidad y página `/contacto` conf. art. 6 Disp.
 * 954/2025).
 *
 * Se leen de variables de entorno para que al obtener el CUIT y domicilio
 * definitivos no haga falta tocar código: basta con definirlos en Vercel /
 * `.env.local`.
 */
export const LEGAL_IDENTITY = {
  razonSocial: process.env.LEGAL_HOLDER_NAME || 'Titular de El Potrero (en trámite de inscripción)',
  cuit: process.env.LEGAL_CUIT || 'En trámite de alta (Monotributo)',
  domicilioLegal: process.env.LEGAL_ADDRESS || 'La Plata, Provincia de Buenos Aires, República Argentina',
  emailContacto: process.env.LEGAL_CONTACT_EMAIL || 'contacto@elpotrero.ar',
  emailPrivacidad: process.env.LEGAL_PRIVACY_EMAIL || process.env.LEGAL_CONTACT_EMAIL || 'privacidad@elpotrero.ar',
  horarioAtencion:
    process.env.LEGAL_SUPPORT_HOURS || 'Lunes a viernes hábiles de 9:00 a 17:00 hs (8 horas diarias)',
  fechaPublicacion: '13 de noviembre de 2026',
} as const

/**
 * Texto oficial del art. 3 de la Resolución AAIP 14/2018 (reemplaza a la
 * Disposición DNPDP 10/2008 derogada). Exhibición obligatoria junto con la
 * información del art. 6 de la Ley 25.326 antes de recolectar datos.
 */
export const AAIP_RES_14_2018_LEGEND =
  'LA AGENCIA DE ACCESO A LA INFORMACIÓN PÚBLICA, en su carácter de Órgano de Control ' +
  'de la Ley N° 25.326, tiene la atribución de atender las denuncias y reclamos que ' +
  'interpongan quienes resulten afectados en sus derechos por incumplimiento de las ' +
  'normas vigentes en materia de protección de datos personales.'

export const ART_6_LEY_25326_NOTICE =
  'Información art. 6 Ley 25.326: Tus datos (nombre, correo e imagen de Google/Facebook, y teléfono opcional) ' +
  'se recolectan para gestionar tu cuenta y tus reservas, y se ceden (solo nombre y teléfono) al Complejo ' +
  'donde reserves. El correo y el nombre son obligatorios para operar; podés ejercer tus derechos de acceso, ' +
  'rectificación, actualización y supresión gratuitamente desde tu perfil o en ' +
  LEGAL_IDENTITY.emailPrivacidad +
  '.'

/**
 * Acuerdo Comercial B2B para Complejos Deportivos (Ítem 3.8 de PLAN-LANZAMIENTO.md).
 * Regula el cobro directo de señas en cuenta del Complejo, la obligación de
 * devolución, la subrogación a favor de El Potrero y la confidencialidad de los
 * datos cedidos del jugador. Documento completo en `legal/acuerdo-complejos-v1.md`.
 */
export const VENUE_B2B_AGREEMENT_TEXT = `ACUERDO DE VINCULACIÓN PARA COMPLEJOS DEPORTIVOS — EL POTRERO (v1)

1. ROL DE INTERMEDIACIÓN Y COBRO DIRECTO DE SEÑAS
El Potrero provee la plataforma tecnológica de reservas. Las señas abonadas por los jugadores (por QR / Mercado Pago vinculado por OAuth o por transferencia bancaria al CBU/Alias del Complejo) ingresan de forma directa e íntegra a la cuenta de titularidad del Complejo. El Potrero no recauda, retiene ni custodia dichos fondos.

2. OBLIGACIÓN DE REEMBOLSO, PENALIDADES Y MANTENIMIENTO DE SALDO
Dado que el Complejo percibe directamente el 100% de la seña, asume la obligación exclusiva de restituir el importe total de la seña en dinero al jugador dentro de los diez (10) días hábiles cuando corresponda (cancelación del Complejo o error de grilla —de oficio y sin que el jugador deba reclamarlo—, cancelación del jugador con más de 6 horas de anticipación, ejercicio tempestivo del derecho de arrepentimiento antes del uso del turno, o lluvia que impida jugar en cancha descubierta). Si el Complejo opera con Mercado Pago conectado, se obliga a mantener saldo suficiente para procesar reembolsos o a restituir por transferencia en el mismo plazo. El incumplimiento activa intimación por 5 días hábiles, suspensión preventiva de la publicación y baja definitiva en caso de reincidencia.

3. SUBROGACIÓN Y REPETICIÓN A FAVOR DE EL POTRERO
En caso de que, por aplicación de la responsabilidad solidaria del art. 40 de la Ley 24.240, El Potrero abone o restituya al jugador una seña o indemnización originada en un turno del Complejo o en la falta de devolución oportuna por parte del Complejo, El Potrero quedará automáticamente subrogado en los derechos del jugador (arts. 914 y ss. del Código Civil y Comercial de la Nación) y el Complejo deberá reintegrarle a El Potrero la totalidad de lo abonado dentro de los cinco (5) días hábiles de intimado, pudiendo suspenderse preventivamente la publicación del Complejo hasta su efectivo pago.

4. PROTECCIÓN DE DATOS PERSONALES DE LOS JUGADORES Y RESERVAS MANUALES
El Complejo recibe únicamente el nombre y el teléfono del jugador con reserva activa (y, en su caso, el comprobante de transferencia enviado en el chat) con el único fin de identificarlo y coordinar el turno reservado. Queda terminantemente prohibido utilizar dichos datos para enviar publicidad o promociones no solicitadas (spam), cederlos a terceros o conservarlos una vez cumplida la finalidad del turno. En reservas manuales cargadas a nombre de un tercero, el Complejo declara haberle informado previamente y contar con su consentimiento.

5. FACTURACIÓN, PRECIOS Y HABILITACIÓN
El Complejo es el único prestador del servicio deportivo de alquiler de cancha, se obliga a mantener actualizada su grilla y respetar los precios publicados, cuenta con habilitación municipal y seguro de responsabilidad civil vigentes, y es responsable de emitir al jugador el comprobante fiscal correspondiente por el total del turno.`

export const VENUE_B2B_AGREEMENT = {
  version: LEGAL_DOCUMENTS.acuerdoComplejo.version,
  sha256: LEGAL_DOCUMENTS.acuerdoComplejo.sha256,
  sourcePath: LEGAL_DOCUMENTS.acuerdoComplejo.sourcePath,
  checkboxText:
    'Acepto el Acuerdo Comercial para Complejos Deportivos de El Potrero, incluyendo la obligación de devolución de señas, la cláusula de subrogación y el deber de confidencialidad de los datos de los jugadores.',
} as const
