ALTER TABLE "classes" DROP CONSTRAINT "classes_academic_year_id_academic_years_id_fk";
--> statement-breakpoint
ALTER TABLE "enrollments" DROP CONSTRAINT "enrollments_academic_year_id_academic_years_id_fk";
--> statement-breakpoint
ALTER TABLE "semesters" DROP CONSTRAINT "semesters_academic_year_id_academic_years_id_fk";
--> statement-breakpoint
ALTER TABLE "class_teachers" ADD COLUMN "role" text DEFAULT 'pendamping' NOT NULL;--> statement-breakpoint
ALTER TABLE "classes" ADD CONSTRAINT "classes_academic_year_id_academic_years_id_fk" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_academic_year_id_academic_years_id_fk" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "semesters" ADD CONSTRAINT "semesters_academic_year_id_academic_years_id_fk" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "class_teachers_satu_wali_idx" ON "class_teachers" USING btree ("class_id") WHERE "class_teachers"."role" = 'wali';--> statement-breakpoint
ALTER TABLE "class_teachers" ADD CONSTRAINT "class_teachers_role_check" CHECK ("class_teachers"."role" in ('wali','pendamping'));