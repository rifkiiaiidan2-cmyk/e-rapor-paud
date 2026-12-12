-- tujuan: isi berkas migrasi KOSONG hasil `pnpm --filter @erapor/web exec drizzle-kit generate --custom --name rls_ceklis`
-- (dibuat SESUDAH migrasi tabel checklist_entries hasil `pnpm db:generate`). Salin apa adanya.
ALTER TABLE checklist_entries ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY lembaga_sendiri ON checklist_entries FOR ALL TO erapor_app
  USING (institution_id = nullif(current_setting('app.lembaga', true), ''))
  WITH CHECK (institution_id = nullif(current_setting('app.lembaga', true), ''));
