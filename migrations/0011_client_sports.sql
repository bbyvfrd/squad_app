CREATE TABLE "client_sports" (
	"profile_id" uuid NOT NULL,
	"sport_id" smallint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "client_sports_profile_id_sport_id_pk" PRIMARY KEY("profile_id","sport_id")
);
--> statement-breakpoint
ALTER TABLE "client_sports" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "client_sports" ADD CONSTRAINT "client_sports_profile_id_client_profiles_profile_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."client_profiles"("profile_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "client_sports" ADD CONSTRAINT "client_sports_sport_id_sports_id_fk" FOREIGN KEY ("sport_id") REFERENCES "public"."sports"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "client_sports_sport_idx" ON "client_sports" USING btree ("sport_id");--> statement-breakpoint
CREATE POLICY "cs_select" ON "client_sports" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select auth.uid()) = profile_id);