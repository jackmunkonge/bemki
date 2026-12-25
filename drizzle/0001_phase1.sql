CREATE TYPE "public"."export_format" AS ENUM('csv', 'apkg', 'ankiconnect');--> statement-breakpoint
CREATE TYPE "public"."feedback_attachment_kind" AS ENUM('file', 'screenshot', 'recording');--> statement-breakpoint
CREATE TYPE "public"."feedback_status" AS ENUM('new', 'planned', 'done', 'wont_do');--> statement-breakpoint
CREATE TYPE "public"."feedback_type" AS ENUM('bug', 'feature');--> statement-breakpoint
ALTER TYPE "public"."notification_kind" ADD VALUE 'homework_due';--> statement-breakpoint
ALTER TYPE "public"."notification_kind" ADD VALUE 'class_moved';--> statement-breakpoint
ALTER TYPE "public"."notification_kind" ADD VALUE 'feedback_new';--> statement-breakpoint
ALTER TYPE "public"."notification_kind" ADD VALUE 'feedback_status';--> statement-breakpoint
ALTER TYPE "public"."notification_kind" ADD VALUE 'feedback_reply';--> statement-breakpoint
CREATE TABLE "class_session" (
	"id" text PRIMARY KEY NOT NULL,
	"uid" text NOT NULL,
	"course_id" text NOT NULL,
	"slot_date" date NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"sequence" integer DEFAULT 0 NOT NULL,
	"moved_from" timestamp with time zone,
	"moved_by" text,
	"moved_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "class_session_uid_unique" UNIQUE("uid")
);
--> statement-breakpoint
CREATE TABLE "deck_mapping" (
	"id" text PRIMARY KEY NOT NULL,
	"course_id" text NOT NULL,
	"content_type" "content_type" NOT NULL,
	"deck" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "feedback" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text,
	"type" "feedback_type" NOT NULL,
	"status" "feedback_status" DEFAULT 'new' NOT NULL,
	"did" text DEFAULT '' NOT NULL,
	"expected" text DEFAULT '' NOT NULL,
	"happened" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"rating" integer,
	"page" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "feedback_attachment" (
	"id" text PRIMARY KEY NOT NULL,
	"feedback_id" text NOT NULL,
	"kind" "feedback_attachment_kind" NOT NULL,
	"storage_key" text NOT NULL,
	"filename" text NOT NULL,
	"content_type" text NOT NULL,
	"size" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "feedback_attachment_storage_key_unique" UNIQUE("storage_key")
);
--> statement-breakpoint
CREATE TABLE "feedback_reply" (
	"id" text PRIMARY KEY NOT NULL,
	"feedback_id" text NOT NULL,
	"user_id" text,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "export_job" ALTER COLUMN "format" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "export_job" ALTER COLUMN "format" SET DATA TYPE "public"."export_format" USING "format"::"public"."export_format";--> statement-breakpoint
ALTER TABLE "export_job" ALTER COLUMN "format" SET DEFAULT 'csv'::"public"."export_format";--> statement-breakpoint
ALTER TABLE "card" ADD COLUMN "tags" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "card" ADD COLUMN "anki_note_id" bigint;--> statement-breakpoint
ALTER TABLE "course" ADD COLUMN "schedule" jsonb;--> statement-breakpoint
ALTER TABLE "export_job" ADD COLUMN "card_ids" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "export_job" ADD COLUMN "by_course" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "class_session" ADD CONSTRAINT "class_session_course_id_course_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."course"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_session" ADD CONSTRAINT "class_session_moved_by_user_id_fk" FOREIGN KEY ("moved_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deck_mapping" ADD CONSTRAINT "deck_mapping_course_id_course_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."course"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback_attachment" ADD CONSTRAINT "feedback_attachment_feedback_id_feedback_id_fk" FOREIGN KEY ("feedback_id") REFERENCES "public"."feedback"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback_reply" ADD CONSTRAINT "feedback_reply_feedback_id_feedback_id_fk" FOREIGN KEY ("feedback_id") REFERENCES "public"."feedback"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback_reply" ADD CONSTRAINT "feedback_reply_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "class_session_slot_unique" ON "class_session" USING btree ("course_id","slot_date");--> statement-breakpoint
CREATE INDEX "class_session_starts_idx" ON "class_session" USING btree ("starts_at");--> statement-breakpoint
CREATE UNIQUE INDEX "deck_mapping_unique" ON "deck_mapping" USING btree ("course_id","content_type");--> statement-breakpoint
CREATE INDEX "feedback_status_idx" ON "feedback" USING btree ("status");