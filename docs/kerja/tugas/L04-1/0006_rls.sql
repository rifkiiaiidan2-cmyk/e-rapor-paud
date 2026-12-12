-- tujuan: isi berkas migrasi KOSONG hasil `pnpm --filter @erapor/web exec drizzle-kit generate --custom --name rls`
-- Rancangan L04-1. Salin apa adanya; jangan mengubah nama peran, nama kebijakan, atau daftar tabel.
--
-- Peran:
--   erapor_app       aplikasi web untuk lembaga. Bukan superuser, TIDAK melewati RLS.
--   erapor_platform  pengelola platform dan aktivasi token. Melewati RLS (BYPASSRLS), bukan superuser.
-- Kata sandinya TIDAK ada di sini: diatur scripts/peran-db.ts dari DATABASE_URL_APP dan DATABASE_URL_PLATFORM.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'erapor_app') THEN
    CREATE ROLE erapor_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'erapor_platform') THEN
    CREATE ROLE erapor_platform LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE BYPASSRLS;
  END IF;
END $$;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO erapor_app, erapor_platform;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO erapor_app, erapor_platform;
--> statement-breakpoint
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO erapor_app, erapor_platform;
--> statement-breakpoint
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO erapor_app, erapor_platform;
--> statement-breakpoint
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO erapor_app, erapor_platform;
--> statement-breakpoint
-- Log audit hanya bisa ditambah dan dibaca, oleh siapa pun selain pemilik tabel.
REVOKE UPDATE, DELETE ON audit_logs FROM erapor_app, erapor_platform;
--> statement-breakpoint
-- Kurikulum global: aplikasi lembaga hanya membaca. Impor template lewat erapor_platform.
REVOKE INSERT, UPDATE, DELETE ON curriculum_versions, curriculum_nodes FROM erapor_app;
--> statement-breakpoint
-- Tabel berlembaga langsung: baris terlihat hanya bila institution_id = lembaga di konteks transaksi.
-- nullif(..., '') karena setelah set_config(..., true) berakhir, nilainya kembali '' (bukan NULL).
ALTER TABLE institution_profiles ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY lembaga_sendiri ON institution_profiles FOR ALL TO erapor_app
  USING (institution_id = nullif(current_setting('app.lembaga', true), ''))
  WITH CHECK (institution_id = nullif(current_setting('app.lembaga', true), ''));
--> statement-breakpoint
ALTER TABLE access_tokens ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY lembaga_sendiri ON access_tokens FOR ALL TO erapor_app
  USING (institution_id = nullif(current_setting('app.lembaga', true), ''))
  WITH CHECK (institution_id = nullif(current_setting('app.lembaga', true), ''));
--> statement-breakpoint
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY lembaga_sendiri ON audit_logs FOR ALL TO erapor_app
  USING (institution_id = nullif(current_setting('app.lembaga', true), ''))
  WITH CHECK (institution_id = nullif(current_setting('app.lembaga', true), ''));
--> statement-breakpoint
ALTER TABLE academic_years ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY lembaga_sendiri ON academic_years FOR ALL TO erapor_app
  USING (institution_id = nullif(current_setting('app.lembaga', true), ''))
  WITH CHECK (institution_id = nullif(current_setting('app.lembaga', true), ''));
--> statement-breakpoint
ALTER TABLE semesters ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY lembaga_sendiri ON semesters FOR ALL TO erapor_app
  USING (institution_id = nullif(current_setting('app.lembaga', true), ''))
  WITH CHECK (institution_id = nullif(current_setting('app.lembaga', true), ''));
--> statement-breakpoint
ALTER TABLE classes ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY lembaga_sendiri ON classes FOR ALL TO erapor_app
  USING (institution_id = nullif(current_setting('app.lembaga', true), ''))
  WITH CHECK (institution_id = nullif(current_setting('app.lembaga', true), ''));
--> statement-breakpoint
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY lembaga_sendiri ON students FOR ALL TO erapor_app
  USING (institution_id = nullif(current_setting('app.lembaga', true), ''))
  WITH CHECK (institution_id = nullif(current_setting('app.lembaga', true), ''));
--> statement-breakpoint
ALTER TABLE enrollments ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY lembaga_sendiri ON enrollments FOR ALL TO erapor_app
  USING (institution_id = nullif(current_setting('app.lembaga', true), ''))
  WITH CHECK (institution_id = nullif(current_setting('app.lembaga', true), ''));
--> statement-breakpoint
-- Tabel tanpa institution_id: lembaganya diturunkan dari induk. Subkueri ke induk juga tunduk RLS,
-- jadi baris anak hanya terlihat bila induknya terlihat.
ALTER TABLE quota_changes ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY lembaga_sendiri ON quota_changes FOR ALL TO erapor_app
  USING (EXISTS (SELECT 1 FROM access_tokens t WHERE t.id = quota_changes.token_id))
  WITH CHECK (EXISTS (SELECT 1 FROM access_tokens t WHERE t.id = quota_changes.token_id));
--> statement-breakpoint
ALTER TABLE class_teachers ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY lembaga_sendiri ON class_teachers FOR ALL TO erapor_app
  USING (EXISTS (SELECT 1 FROM classes c WHERE c.id = class_teachers.class_id))
  WITH CHECK (EXISTS (SELECT 1 FROM classes c WHERE c.id = class_teachers.class_id));
--> statement-breakpoint
ALTER TABLE invitation_classes ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY lembaga_sendiri ON invitation_classes FOR ALL TO erapor_app
  USING (EXISTS (SELECT 1 FROM classes c WHERE c.id = invitation_classes.class_id))
  WITH CHECK (EXISTS (SELECT 1 FROM classes c WHERE c.id = invitation_classes.class_id));
