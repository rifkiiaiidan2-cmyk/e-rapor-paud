-- Rancangan L05-1: RLS tabel checklist_entries (dokumen rancangan docs/kerja/tugas/L05-1/rls_ceklis.sql).
-- Tabel baru di langkah 5 ke atas lahir langsung dengan RLS (keputusan STATUS 2026-12-08).
ALTER TABLE checklist_entries ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY lembaga_sendiri ON checklist_entries FOR ALL TO erapor_app
  USING (institution_id = nullif(current_setting('app.lembaga', true), ''))
  WITH CHECK (institution_id = nullif(current_setting('app.lembaga', true), ''));
