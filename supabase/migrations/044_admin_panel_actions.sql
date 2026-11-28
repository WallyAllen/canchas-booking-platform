-- 044_admin_panel_actions.sql
--
-- Cablea los botones inertes del panel de platform_admin (5.5 del plan de
-- lanzamiento) y, de paso, deja rastro de lo que un admin hace (5.1): las dos
-- cosas comparten la misma tabla nueva, así que van en una sola migración.
--
-- No se agrega ninguna cola de moderación para reviews: "Aprobar" se saca del
-- panel (las reseñas se siguen publicando solas, como hoy) y el único botón
-- que queda es "Eliminar", que ya tenía policy de DELETE (039).

-- ---------------------------------------------------------------------------
-- 1. Ban de usuarios: bloquear login y reservas nuevas, no borrar nada.
-- ---------------------------------------------------------------------------
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_banned BOOLEAN NOT NULL DEFAULT false;

-- protect_profile_fields() (013 → 036 → 037) ya protege `role` y las columnas
-- de consentimiento contra que el propio usuario se las cambie desde el
-- navegador. `is_banned` necesita la misma protección por la misma razón: si
-- no, un usuario baneado se desbanea con un UPDATE directo a su fila (la
-- policy de UPDATE de 002 es `auth.uid() = id`, sin restricción de columnas).
CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS TRIGGER AS $$
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF public.is_platform_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role THEN
    RAISE EXCEPTION 'Unauthorized: Cannot change role without platform_admin privileges';
  END IF;

  IF NEW.is_banned IS DISTINCT FROM OLD.is_banned THEN
    RAISE EXCEPTION 'Unauthorized: Cannot change ban status without platform_admin privileges';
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

-- ---------------------------------------------------------------------------
-- 2. Bitácora de acciones de admin.
--
-- Solo registra las acciones administrativas que este archivo cablea (cambio
-- de rol, ban, suspensión de venue, borrado de reseña) — no instrumenta el
-- acceso de lectura vía `createAdminClient()` en otros módulos (transferencias,
-- webhook de Mercado Pago), que son flujos del sistema, no un admin navegando.
-- Append-only a propósito: sin policy de UPDATE ni DELETE, para que la
-- bitácora no se pueda editar después de escrita.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID NOT NULL REFERENCES public.profiles(id),
  action TEXT NOT NULL,
  target_table TEXT NOT NULL,
  target_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_log_target
  ON public.admin_audit_log (target_table, target_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_log_admin
  ON public.admin_audit_log (admin_id, created_at);

ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Platform admins can read the audit log"
ON public.admin_audit_log
FOR SELECT USING (public.is_platform_admin());

CREATE POLICY "Platform admins can log their own actions"
ON public.admin_audit_log
FOR INSERT WITH CHECK (public.is_platform_admin() AND admin_id = auth.uid());
