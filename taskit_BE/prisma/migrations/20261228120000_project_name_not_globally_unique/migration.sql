-- Project names no longer have to be unique across all users. Each URL carries the project id,
-- and the app keeps names unique among the projects one person belongs to.
DROP INDEX IF EXISTS "public"."Project_name_key";
