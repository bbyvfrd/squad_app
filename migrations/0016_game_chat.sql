-- A group chat for each game: its messages, a counter that numbers the changes to them, and
-- how far each person has read.
CREATE TYPE "public"."message_remover" AS ENUM('author', 'organizer');--> statement-breakpoint
CREATE TABLE "game_chat_reads" (
	"game_id" uuid NOT NULL,
	"profile_id" uuid NOT NULL,
	"last_seq" integer NOT NULL,
	CONSTRAINT "game_chat_reads_game_id_profile_id_pk" PRIMARY KEY("game_id","profile_id")
);
--> statement-breakpoint
ALTER TABLE "game_chat_reads" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "game_chats" (
	"game_id" uuid PRIMARY KEY NOT NULL,
	"last_change" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "game_chats" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "game_messages" (
	"id" uuid PRIMARY KEY NOT NULL,
	"game_id" uuid NOT NULL,
	"author_id" uuid NOT NULL,
	"body" text NOT NULL,
	"seq" integer NOT NULL,
	"change" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"removed_at" timestamp with time zone,
	"removed_by" "message_remover",
	CONSTRAINT "game_messages_body_check" CHECK (char_length(body) between 1 and 1000),
	CONSTRAINT "game_messages_removed_check" CHECK ((removed_at is null) = (removed_by is null))
);
--> statement-breakpoint
ALTER TABLE "game_messages" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "game_chat_reads" ADD CONSTRAINT "game_chat_reads_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_chat_reads" ADD CONSTRAINT "game_chat_reads_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_chats" ADD CONSTRAINT "game_chats_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_messages" ADD CONSTRAINT "game_messages_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game_messages" ADD CONSTRAINT "game_messages_author_id_profiles_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "game_chat_reads_profile_idx" ON "game_chat_reads" USING btree ("profile_id");--> statement-breakpoint
CREATE UNIQUE INDEX "game_messages_seq_uq" ON "game_messages" USING btree ("game_id","seq");--> statement-breakpoint
CREATE UNIQUE INDEX "game_messages_change_uq" ON "game_messages" USING btree ("game_id","change");--> statement-breakpoint
CREATE INDEX "game_messages_author_idx" ON "game_messages" USING btree ("author_id");--> statement-breakpoint
-- Hand-authored: drizzle-kit does not track grants. With RLS on and no policy the Data API
-- roles already see no row. They get no privilege either, so a policy added by mistake can't
-- open a chat, the text of a removed message or who reads what. Only src/lib/chat decides
-- who may read, over the owning `postgres` role.
REVOKE ALL ON TABLE public.game_chats, public.game_messages, public.game_chat_reads FROM anon, authenticated;
