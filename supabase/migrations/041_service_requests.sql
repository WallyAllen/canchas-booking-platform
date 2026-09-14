-- 041_service_requests.sql
--
-- Intake para los dos botones legales de acceso público y sin login
-- (Disposición 954/2025, arts. 1, 4 y 5): Arrepentimiento (3.1) y Baja de
-- Servicio (3.2). Ambos comparten la misma mecánica de entrada — reciben el
-- pedido, generan un código de seguimiento y confirman por el mismo medio
-- (correo) — así que comparten una sola tabla en vez de duplicarla.
--
-- Append-mostly, sin RLS abierto a ningún rol de cliente: la escribe y la lee
-- exclusivamente `service_role` desde las server actions, igual que
-- `notification_outbox` (035) y `user_consents` (037). No hay ninguna razón
-- para que el navegador consulte esta tabla directo.
CREATE TYPE public.service_request_kind AS ENUM ('arrepentimiento', 'baja_servicio');
CREATE TYPE public.service_request_status AS ENUM ('pending', 'confirmed', 'completed', 'failed');

CREATE TABLE public.service_requests (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    kind            public.service_request_kind NOT NULL,
    email           TEXT NOT NULL,
    message         TEXT,
    tracking_code   TEXT NOT NULL UNIQUE,
    confirm_token   TEXT UNIQUE,
    status          public.service_request_status NOT NULL DEFAULT 'pending',
    -- Si quien pidió la baja estaba logueado, queda la referencia directa;
    -- si no, se resuelve por email al confirmar. SET NULL y no CASCADE:
    -- la bitácora del pedido tiene que sobrevivir aunque el perfil se anonimice.
    user_id         UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    ip              INET,
    user_agent      TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    confirmed_at    TIMESTAMPTZ,
    completed_at    TIMESTAMPTZ
);

CREATE INDEX idx_service_requests_email ON public.service_requests (email);

ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.service_requests FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.service_requests IS
  'Bitácora de los botones de Arrepentimiento y Baja de Servicio (Disp. 954/2025). '
  'tracking_code es lo que se le informa a quien pidió; confirm_token es el que '
  'viaja en el link de confirmación de baja_servicio (NULL en arrepentimiento, '
  'que no tiene paso de confirmación — la constancia es el propio tracking_code).';
