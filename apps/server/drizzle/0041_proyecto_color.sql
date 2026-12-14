-- 2.6.0: color y emoji opcionales de cada proyecto
ALTER TABLE "projects" ADD COLUMN "color" text;
--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "emoji" text;
