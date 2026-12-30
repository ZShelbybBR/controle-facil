-- ============================================================
-- FIX: "new row violates row-level security policy" ao ANEXAR
-- comprovante (upload de foto para o bucket 'receipts').
-- O bucket tinha RLS no storage mas faltava a política de INSERT.
-- Idempotente: pode rodar quantas vezes quiser.
-- ============================================================

-- Garante que o bucket existe e é público (a URL pública é usada no app)
INSERT INTO storage.buckets (id, name, public)
VALUES ('receipts', 'receipts', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Autoriza o dono a enviar/ver/editar/apagar foto na pasta dele dentro do bucket
DROP POLICY IF EXISTS "receipts_select_own" ON storage.objects;
DROP POLICY IF EXISTS "receipts_insert_own" ON storage.objects;
DROP POLICY IF EXISTS "receipts_update_own" ON storage.objects;
DROP POLICY IF EXISTS "receipts_delete_own" ON storage.objects;

CREATE POLICY "receipts_select_own" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'receipts'
    AND name LIKE '%/' || auth.uid()::text || '/%'
  );

CREATE POLICY "receipts_insert_own" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'receipts'
    AND name LIKE '%/' || auth.uid()::text || '/%'
  );

CREATE POLICY "receipts_update_own" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'receipts'
    AND name LIKE '%/' || auth.uid()::text || '/%'
  );

CREATE POLICY "receipts_delete_own" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'receipts'
    AND name LIKE '%/' || auth.uid()::text || '/%'
  );