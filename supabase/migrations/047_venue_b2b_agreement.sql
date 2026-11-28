-- Migration 047: Aceptación obligatoria del Acuerdo B2B en el alta de complejos (Ítem 3.8)
--
-- Invariante:
-- 1. Extiende `public.consent_kind` con `'acuerdo_complejo'` para registrar en
--    `user_consents` (append-only) la aceptación del acuerdo comercial con
--    fecha del servidor, versión, SHA-256, texto de la casilla e IP.
-- 2. Agrega `b2b_agreement_accepted_at` y `b2b_agreement_version` en `venues`,
--    protegidos por trigger para que solo `service_role` pueda escribirlos.

ALTER TYPE public.consent_kind ADD VALUE IF NOT EXISTS 'acuerdo_complejo';

ALTER TABLE public.venues
    ADD COLUMN IF NOT EXISTS b2b_agreement_accepted_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS b2b_agreement_version TEXT;

CREATE OR REPLACE FUNCTION public.protect_venue_mp_enabled()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF (
        NEW.mp_enabled IS DISTINCT FROM OLD.mp_enabled
        OR NEW.b2b_agreement_accepted_at IS DISTINCT FROM OLD.b2b_agreement_accepted_at
        OR NEW.b2b_agreement_version IS DISTINCT FROM OLD.b2b_agreement_version
    )
       AND COALESCE(auth.role(), '') <> 'service_role'
       AND COALESCE(current_setting('role', true), '') <> 'service_role'
       AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role')
       AND session_user NOT IN ('postgres', 'supabase_admin', 'service_role')
    THEN
        RAISE EXCEPTION 'Los campos de vinculación MP y aceptación de acuerdo B2B solo se escriben desde el servidor';
    END IF;
    RETURN NEW;
END;
$$;
