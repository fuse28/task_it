# TaskIt deployment checklist

Target setup: **frontend on Vercel**, **backend in Docker** (Render / Railway / Fly, later AWS), **Postgres on Neon / Supabase / RDS**.

## 1. Environment variables

### Backend (`taskit_BE`)

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | Use the **direct (non-pooled)** connection string. The assistant's checkpointer holds its own connection and does not work well through a transaction pooler. Add `?sslmode=require` if the host needs SSL. |
| `JWT_SECRET` | yes | Long random value (`openssl rand -base64 48`). Never reuse the development one. |
| `GEMINI_API_KEY` | yes | From https://aistudio.google.com/apikey. Create a separate key for production. Free-tier data may be used by Google and read by people; enable billing before real client data, and it is required to serve users in the EEA, UK or Switzerland. |
| `CORS_ORIGIN` | yes | Your frontend URL(s), comma-separated, e.g. `https://taskit.vercel.app`. If unset, every origin is allowed. |
| `APP_URL` | yes | Frontend URL; used in invitation email links. |
| `SMTP_HOST` `SMTP_PORT` `SMTP_USER` `SMTP_PASS` `MAIL_FROM` | for email | Check the host allows outbound SMTP (some free tiers block it). Gmail app passwords are fine for a demo; use SES, Resend or Postmark for real sending. |
| `GOOGLE_CLIENT_ID` | if Google login is used | Add the production frontend URL to the OAuth client's authorised origins. |
| `AI_DAILY_TOKEN_LIMIT` | optional | Per-user daily tokens (default 200000). |
| `AI_GLOBAL_DAILY_TOKEN_LIMIT` | recommended | Ceiling for all users together per day (default 2000000). |
| `AI_ENABLED` | optional | `false` turns every AI feature off (restart needed). |
| `GEMINI_MODEL`, `GEMINI_GUARD_MODEL` | optional | Default `gemini-3.5-flash-lite`. |
| `PORT` | optional | Defaults to 5000 in the image. Render/Railway set it for you. |
| `RUN_MIGRATIONS` | optional | `true` (default) runs `prisma migrate deploy` on every start. Set `false` to run it as a separate release step. |

Do not commit `.env`. Set these in the host's dashboard. **Rotate the Gmail app password and any key that has ever been pasted into chat or a screenshot.**

### Frontend (`taskit_FE`, set in Vercel)

| Variable | Notes |
|---|---|
| `NEXT_PUBLIC_API_URL` | Public URL of the backend, e.g. `https://taskit-api.onrender.com` (no trailing slash). Baked in at build time: redeploy after changing it. |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Same Google client id. |

## 2. Before the first deploy

- [ ] Create the Postgres database and copy the **direct** connection string.
- [ ] Build the image locally once: `docker build -t taskit-api taskit_BE` (the Dockerfile was written but not yet built; do this first and fix anything it reports).
- [ ] Run it against a scratch database: `docker run --env-file taskit_BE/.env -p 5000:5000 taskit-api`, then open `http://localhost:5000/health`.
- [ ] Set a **billing alert / spend limit** on every paid account (Google AI Studio if billing is on, host, database).
- [ ] Backend host needs **at least 1 GB RAM** (the local embedding model and ONNX runtime). 512 MB hosts will crash or restart.
- [ ] Health check path: `/health`.

## 3. Deploy order

1. Database.
2. Backend (the container applies migrations on start). Confirm `/health` returns OK and the logs show the migrations ran.
3. Set `NEXT_PUBLIC_API_URL` in Vercel, deploy the frontend (root directory `taskit_FE`).
4. Put the real frontend URL into `CORS_ORIGIN` and `APP_URL`, redeploy the backend.
5. Add the frontend URL to the Google OAuth authorised origins.

## 4. Smoke test on the live URL

- [ ] Sign up, log in, log out, wrong password shows an error.
- [ ] Create a project, stages and tasks; drag a task between stages.
- [ ] Invite a member: the email arrives and the link opens the live app (not localhost).
- [ ] Flow diagram and whiteboard: draw, reload, content persists.
- [ ] Assistant: ask a project question, ask an off-topic one (gets the fixed reply), propose a change and approve it.
- [ ] Restart the backend while an approval is pending: it still resumes (checkpointer works).

## 5. Before sharing the link publicly

- [ ] **Restrict or verify signups** (email verification or invite-only). Without it, anyone can create accounts, each with a fresh AI budget. The global cap bounds the damage but not the abuse.
- [ ] Password reset flow (not built yet).
- [ ] tldraw shows a "Get a license for production" watermark; a license is needed for commercial use.
- [ ] Free-tier hosts sleep when idle (Render): the first request can take 30 to 60 seconds. Warn demo viewers or use a paid instance for client demos.
- [ ] Error monitoring (Sentry) and uptime check on `/health`.

## 6. Moving to AWS later

Same image. App Runner or ECS Fargate for the container, RDS Postgres (direct endpoint), Secrets Manager for the variables above, SES for email, CloudWatch alarms. Vercel can keep serving the frontend.
