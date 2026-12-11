-- Rancangan L06-1 misi 1: RLS tabel semester_records dan growth_ratings.
-- Tabel baru lahir langsung dengan RLS (keputusan STATUS 2026-12-08); pola sama dengan 0008.
ALTER TABLE semester_records ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY lembaga_sendiri ON semester_records FOR ALL TO erapor_app
  USING (institution_id = nullif(current_setting('app.lembaga', true), ''))
  WITH CHECK (institution_id = nullif(current_setting('app.lembaga', true), ''));
--> statement-breakpoint
ALTER TABLE growth_ratings ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY lembaga_sendiri ON growth_ratings FOR ALL TO erapor_app
  USING (institution_id = nullif(current_setting('app.lembaga', true), ''))
  WITH CHECK (institution_id = nullif(current_setting('app.lembaga', true), ''));
