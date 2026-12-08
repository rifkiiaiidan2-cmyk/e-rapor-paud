CREATE TABLE "invitation_classes" (
	"invitation_id" text PRIMARY KEY NOT NULL,
	"class_id" uuid NOT NULL,
	"role" text DEFAULT 'pendamping' NOT NULL,
	CONSTRAINT "invitation_classes_role_check" CHECK ("invitation_classes"."role" in ('wali','pendamping'))
);
--> statement-breakpoint
ALTER TABLE "invitation_classes" ADD CONSTRAINT "invitation_classes_invitation_id_invitation_id_fk" FOREIGN KEY ("invitation_id") REFERENCES "public"."invitation"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitation_classes" ADD CONSTRAINT "invitation_classes_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "invitation_classes_class_idx" ON "invitation_classes" USING btree ("class_id");