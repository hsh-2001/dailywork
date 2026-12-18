ALTER TABLE "ot_records"
  ADD COLUMN IF NOT EXISTS "projects" text[] NOT NULL DEFAULT ARRAY[]::text[];

UPDATE "ot_records"
SET "projects" = ARRAY["project"]
WHERE "project" IS NOT NULL
  AND "project" <> ''
  AND cardinality("projects") = 0;
