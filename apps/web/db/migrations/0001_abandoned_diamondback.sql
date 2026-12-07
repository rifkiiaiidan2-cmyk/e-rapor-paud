CREATE TABLE "curriculum_nodes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"version_id" uuid NOT NULL,
	"parent_id" uuid,
	"kind" text NOT NULL,
	"code" text NOT NULL,
	"title" text NOT NULL,
	"sort_order" integer NOT NULL,
	CONSTRAINT "curriculum_nodes_kind_check" CHECK ("curriculum_nodes"."kind" in ('element','outcome','subelement','objective','dimension','growth_item'))
);
--> statement-breakpoint
CREATE TABLE "curriculum_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"source_note" text,
	"version_number" integer NOT NULL,
	"status" text DEFAULT 'aktif' NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "curriculum_versions_code_unique" UNIQUE("code"),
	CONSTRAINT "curriculum_versions_status_check" CHECK ("curriculum_versions"."status" in ('aktif','arsip'))
);
--> statement-breakpoint
ALTER TABLE "curriculum_nodes" ADD CONSTRAINT "curriculum_nodes_version_id_curriculum_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."curriculum_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curriculum_nodes" ADD CONSTRAINT "curriculum_nodes_parent_id_curriculum_nodes_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."curriculum_nodes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "curriculum_nodes_induk_kode_idx" ON "curriculum_nodes" USING btree ("version_id","parent_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX "curriculum_nodes_akar_kode_idx" ON "curriculum_nodes" USING btree ("version_id","kind","code") WHERE "curriculum_nodes"."parent_id" is null;--> statement-breakpoint
CREATE INDEX "curriculum_nodes_version_idx" ON "curriculum_nodes" USING btree ("version_id","sort_order");--> statement-breakpoint
CREATE INDEX "curriculum_nodes_parent_idx" ON "curriculum_nodes" USING btree ("parent_id");--> statement-breakpoint
CREATE UNIQUE INDEX "curriculum_versions_nomor_idx" ON "curriculum_versions" USING btree ("version_number");