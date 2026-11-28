-- Migration 045: Credenciales OAuth de Mercado Pago por complejo (Split / QR dinámico)
--
-- Invariante de seguridad:
-- 1. `venue_mp_credentials` guarda los tokens OAuth cifrados (AES-256-GCM) de
--    cada complejo. Tiene RLS activado SIN políticas para `anon` ni
--    `authenticated`: ningún cliente web (ni siquiera el dueño del complejo)
--    puede leer los tokens desde el navegador. Solo el backend vía
--    `service_role` puede leerlos o actualizarlos.
-- 2. `venues.mp_enabled` es un booleano público que le permite al checkout saber
--    si el complejo acepta Mercado Pago sin tocar `venue_mp_credentials`.
-- 3. Un trigger sincroniza `venues.mp_enabled` al insertar/borrar en
--    `venue_mp_credentials`, y otro trigger impide que el dueño del complejo
--    modifique `mp_enabled` a mano con un `UPDATE public.venues`.

ALTER TABLE public.venues
    ADD COLUMN IF NOT EXISTS mp_enabled BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS public.venue_mp_credentials (
    venue_id UUID PRIMARY KEY REFERENCES public.venues(id) ON DELETE CASCADE,
    mp_user_id TEXT NOT NULL,
    access_token_encrypted TEXT NOT NULL,
    refresh_token_encrypted TEXT NOT NULL,
    public_key TEXT,
    expires_at TIMESTAMPTZ NOT NULL,
    connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS activado sin políticas: deniega todo a `anon` y `authenticated`.
-- Solo `service_role` (createAdminClient en servidor) opera sobre esta tabla.
ALTER TABLE public.venue_mp_credentials ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.venue_mp_credentials FROM anon, authenticated;

CREATE TRIGGER handle_updated_at_venue_mp_credentials
    BEFORE UPDATE ON public.venue_mp_credentials
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Impide que un venue_admin cambie `mp_enabled` directamente en `venues`.
CREATE OR REPLACE FUNCTION public.protect_venue_mp_enabled()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.mp_enabled IS DISTINCT FROM OLD.mp_enabled
       AND COALESCE(auth.role(), '') <> 'service_role'
       AND COALESCE(current_setting('role', true), '') <> 'service_role'
       AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role')
       AND session_user NOT IN ('postgres', 'supabase_admin', 'service_role')
    THEN
        RAISE EXCEPTION 'mp_enabled solo puede modificarse al vincular o desvincular Mercado Pago';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_venue_mp_enabled ON public.venues;
CREATE TRIGGER trg_protect_venue_mp_enabled
    BEFORE UPDATE ON public.venues
    FOR EACH ROW EXECUTE FUNCTION public.protect_venue_mp_enabled();

-- Sincroniza `venues.mp_enabled` automáticamente cuando se vincula o desvincula.
CREATE OR REPLACE FUNCTION public.sync_venue_mp_enabled()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE public.venues SET mp_enabled = TRUE WHERE id = NEW.venue_id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE public.venues SET mp_enabled = FALSE WHERE id = OLD.venue_id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_venue_mp_enabled ON public.venue_mp_credentials;
CREATE TRIGGER trg_sync_venue_mp_enabled
    AFTER INSERT OR DELETE ON public.venue_mp_credentials
    FOR EACH ROW EXECUTE FUNCTION public.sync_venue_mp_enabled();
