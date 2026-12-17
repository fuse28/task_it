#!/bin/sh
set -e
# Apply pending database migrations, then start the API. `migrate deploy` is safe to run on every
# start: it only applies migrations that have not been applied yet and never resets data.
# Set RUN_MIGRATIONS=false if you prefer to run it as a separate release step.
if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  npx prisma migrate deploy
fi
exec node task_it/dist/main.js
