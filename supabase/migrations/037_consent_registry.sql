-- 037_consent_registry.sql
--
-- Hasta acá el alta no pedía ni guardaba consentimiento de ningún tipo: el perfil
-- lo crea handle_new_user() (001) a partir de los metadatos del proveedor OAuth,
-- sin intervención del usuario. La cláusula 5.4 de la Política de Privacidad
-- afirma que el consentimiento de transferencia internacional se pide y se
-- registra con fecha y versión. Esta migración es lo que hace verdadera esa
-- afirmación.

CREATE TYPE public.consent_kind AS ENUM (
  'terminos',
  'privacidad',
  'transferencia_internacional',
  'mayoria_de_edad'
);

-- Bitácora de solo-agregado. Es la prueba: una fila por acto de consentimiento,
-- nunca se actualiza ni se borra. Revocar = insertar una fila con granted=false.
CREATE TABLE public.user_consents (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id           UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind              public.consent_kind NOT NULL,
  granted           BOOLEAN NOT NULL,
  document_version  TEXT NOT NULL,   -- 'v1', 'v2', ...
  document_sha256   TEXT NOT NULL,   -- hash del .md publicado
  checkbox_text     TEXT NOT NULL,   -- el texto literal que vio el usuario
  occurred_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ip                INET,
  user_agent        TEXT
);

CREATE INDEX user_consents_user_kind_idx
  ON public.user_consents (user_id, kind, occurred_at DESC);

-- Denormalización en profiles para que el control de acceso sea una lectura
-- barata. La verdad legal está en user_consents; esto es caché.
ALTER TABLE public.profiles
  ADD COLUMN terms_accepted_at        TIMESTAMPTZ,
  ADD COLUMN terms_version            TEXT,
  ADD COLUMN privacy_accepted_at      TIMESTAMPTZ,
  ADD COLUMN privacy_version          TEXT,
  ADD COLUMN intl_transfer_consent_at TIMESTAMPTZ,
  ADD COLUMN intl_transfer_version    TEXT,
  ADD COLUMN age_declared_at          TIMESTAMPTZ;

-- El usuario lee lo suyo (art. 14, derecho de acceso). Nadie escribe salvo
-- service_role: no hay policy de INSERT/UPDATE/DELETE, a propósito.
ALTER TABLE public.user_consents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user_consents_select_own" ON public.user_consents
  FOR SELECT USING (auth.uid() = user_id);

REVOKE INSERT, UPDATE, DELETE ON public.user_consents FROM authenticated, anon;

-- Solo-agregado de verdad, incluso contra un service_role distraído.
CREATE OR REPLACE FUNCTION public.user_consents_append_only()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'user_consents es append-only: para revocar, insertá granted=false';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_user_consents_append_only
  BEFORE UPDATE OR DELETE ON public.user_consents
  FOR EACH ROW EXECUTE FUNCTION public.user_consents_append_only();

-- Las columnas de consentimiento no las puede escribir el cliente. Sin esto,
-- cualquier usuario autenticado podría fabricarse su propio consentimiento con
-- un UPDATE desde el navegador —el RLS de profiles le permite actualizar su
-- fila— y la prueba valdría cero.
-- Base: la versión de 036_remove_credits.sql.
CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS TRIGGER AS $$
BEGIN
  IF auth.role() = 'service_role' THEN RETURN NEW; END IF;
  IF public.is_platform_admin() THEN RETURN NEW; END IF;

  IF NEW.role IS DISTINCT FROM OLD.role THEN
    RAISE EXCEPTION 'Unauthorized: Cannot change role without platform_admin privileges';
  END IF;

  IF NEW.terms_accepted_at        IS DISTINCT FROM OLD.terms_accepted_at
  OR NEW.terms_version            IS DISTINCT FROM OLD.terms_version
  OR NEW.privacy_accepted_at      IS DISTINCT FROM OLD.privacy_accepted_at
  OR NEW.privacy_version          IS DISTINCT FROM OLD.privacy_version
  OR NEW.intl_transfer_consent_at IS DISTINCT FROM OLD.intl_transfer_consent_at
  OR NEW.intl_transfer_version    IS DISTINCT FROM OLD.intl_transfer_version
  OR NEW.age_declared_at          IS DISTINCT FROM OLD.age_declared_at THEN
    RAISE EXCEPTION 'Unauthorized: consent fields are written server-side only';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;
