CREATE TABLE "growth_ratings" (
	"institution_id" text NOT NULL,
	"enrollment_id" uuid NOT NULL,
	"semester_id" uuid NOT NULL,
	"node_id" uuid NOT NULL,
	"rating" text,
	"client_updated_at" timestamp with time zone NOT NULL,
	"updated_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "growth_ratings_enrollment_id_semester_id_node_id_pk" PRIMARY KEY("enrollment_id","semester_id","node_id"),
	CONSTRAINT "growth_ratings_rating_check" CHECK ("growth_ratings"."rating" is null or "growth_ratings"."rating" in ('K','C','B'))
);
--> statement-breakpoint
CREATE TABLE "semester_records" (
	"institution_id" text NOT NULL,
	"enrollment_id" uuid NOT NULL,
	"semester_id" uuid NOT NULL,
	"weight_kg" numeric(5, 1),
	"height_cm" numeric(5, 1),
	"head_cm" numeric(5, 1),
	"sick_days" smallint DEFAULT 0 NOT NULL,
	"permit_days" smallint DEFAULT 0 NOT NULL,
	"absent_days" smallint DEFAULT 0 NOT NULL,
	"field_updated_at" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "semester_records_enrollment_id_semester_id_pk" PRIMARY KEY("enrollment_id","semester_id"),
	CONSTRAINT "semester_records_ukuran_check" CHECK (coalesce("semester_records"."weight_kg", 0) >= 0 and coalesce("semester_records"."height_cm", 0) >= 0 and coalesce("semester_records"."head_cm", 0) >= 0),
	CONSTRAINT "semester_records_hari_check" CHECK ("semester_records"."sick_days" between 0 and 366 and "semester_records"."permit_days" between 0 and 366 and "semester_records"."absent_days" between 0 and 366)
);
--> statement-breakpoint
ALTER TABLE "growth_ratings" ADD CONSTRAINT "growth_ratings_institution_id_organization_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."organization"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "growth_ratings" ADD CONSTRAINT "growth_ratings_enrollment_id_enrollments_id_fk" FOREIGN KEY ("enrollment_id") REFERENCES "public"."enrollments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "growth_ratings" ADD CONSTRAINT "growth_ratings_semester_id_semesters_id_fk" FOREIGN KEY ("semester_id") REFERENCES "public"."semesters"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "growth_ratings" ADD CONSTRAINT "growth_ratings_node_id_curriculum_nodes_id_fk" FOREIGN KEY ("node_id") REFERENCES "public"."curriculum_nodes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "growth_ratings" ADD CONSTRAINT "growth_ratings_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "semester_records" ADD CONSTRAINT "semester_records_institution_id_organization_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."organization"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "semester_records" ADD CONSTRAINT "semester_records_enrollment_id_enrollments_id_fk" FOREIGN KEY ("enrollment_id") REFERENCES "public"."enrollments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "semester_records" ADD CONSTRAINT "semester_records_semester_id_semesters_id_fk" FOREIGN KEY ("semester_id") REFERENCES "public"."semesters"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "semester_records" ADD CONSTRAINT "semester_records_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "growth_ratings_lembaga_idx" ON "growth_ratings" USING btree ("institution_id");--> statement-breakpoint
CREATE INDEX "growth_ratings_semester_idx" ON "growth_ratings" USING btree ("semester_id");--> statement-breakpoint
CREATE INDEX "semester_records_lembaga_idx" ON "semester_records" USING btree ("institution_id");--> statement-breakpoint
CREATE INDEX "semester_records_semester_idx" ON "semester_records" USING btree ("semester_id");