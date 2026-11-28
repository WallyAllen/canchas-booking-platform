-- Bucket privado para los textos legales que sirve la app (Términos, Privacidad
-- y Acuerdo de complejos). Los archivos se suben con
-- scripts/legal/upload-legal-docs.mjs y los lee src/lib/legal/load-legal-source.ts.
--
-- Sin policies sobre este bucket: anon y authenticated no pueden leer ni escribir.
-- Solo service_role (servidor) accede. No agregar una policy que lo abra.
INSERT INTO storage.buckets (id, name, public)
VALUES ('legal-documents', 'legal-documents', false)
ON CONFLICT (id) DO NOTHING;
