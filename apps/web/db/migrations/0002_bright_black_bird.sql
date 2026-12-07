ALTER TABLE "curriculum_nodes" DROP CONSTRAINT "curriculum_nodes_version_id_curriculum_versions_id_fk";
--> statement-breakpoint
ALTER TABLE "curriculum_nodes" DROP CONSTRAINT "curriculum_nodes_parent_id_curriculum_nodes_id_fk";
--> statement-breakpoint
ALTER TABLE "curriculum_nodes" ADD CONSTRAINT "curriculum_nodes_version_id_curriculum_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."curriculum_versions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curriculum_nodes" ADD CONSTRAINT "curriculum_nodes_parent_id_curriculum_nodes_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."curriculum_nodes"("id") ON DELETE restrict ON UPDATE no action;