CREATE TABLE "followups" (
	"id" serial PRIMARY KEY,
	"user_id" text NOT NULL,
	"contact_name" text NOT NULL,
	"contact_email" text,
	"contact_phone" text,
	"company" text,
	"notes" text,
	"status" text DEFAULT 'new_lead' NOT NULL,
	"priority" text DEFAULT 'medium' NOT NULL,
	"next_contact_date" date,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
