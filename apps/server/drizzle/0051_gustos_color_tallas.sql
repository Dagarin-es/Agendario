ALTER TABLE "contact_tastes" ADD COLUMN "color" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "contact_tastes" ADD COLUMN "sizes" jsonb DEFAULT '[]'::jsonb NOT NULL;
