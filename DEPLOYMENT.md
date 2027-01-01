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
| `APP_URL` | yes | Frontend URL; used in the links inside emails (invitations, email confirmation, password reset). |
| `SMTP_HOST` `SMTP_PORT` `SMTP_USER` `SMTP_PASS` `MAIL_FROM` | **yes** | New accounts must confirm their email before they can sign in, and password reset is by email, so **without working email nobody can sign up**. Without `SMTP_HOST` the links are only written to the server log. Check the host allows outbound SMTP (some free tiers block it). Gmail app passwords are fine for a demo; use SES, Resend or Postmark for real sending. |
| `GOOGLE_CLIENT_ID` | if Google login is used | Add the production frontend URL to the OAuth client's authorised origins. |
| `AI_DAILY_TOKEN_LIMIT` | optional | Per-user daily tokens (default 200000). |
| `AI_GLOBAL_DAILY_TOKEN_LIMIT` | recommended | Ceiling for all users together per day (default 2000000). |
| `AI_ENABLED` | optional | `false` turns every AI feature off (restart needed). |
| `GEMINI_MODEL`, `GEMINI_GUARD_MODEL` | optional | Default `gemini-3.5-flash-lite`. |
| `GEMINI_EMBEDDING_MODEL` | optional | Model for the assistant's search, default `gemini-embedding-2`. Changing it rebuilds each project's search index on its next search. Free tier: roughly 100 requests a minute and 1,000 a day (check AI Studio); indexing sends up to 100 texts per request. |
| `DB_POOL_SIZE` | optional | Database connections the app may open, default `5` (ignored if `DATABASE_URL` already has `connection_limit`). Neon's free tier allows about 100 in total. |
| `TRUST_PROXY` | optional | How many proxies sit in front of the API, default `1` in production (the Docker image), `0` otherwise. Render: `1`. Set `0` if the API is reachable directly, or clients can fake their IP to dodge rate limits. |
| `CHECKPOINT_POOL_SIZE` | optional | Separate connections for the assistant's conversation state, default `2`. |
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
- [ ] 512 MB RAM is enough for the backend (it idles at roughly 150 MB). Assistant search uses Gemini's embedding API, so no model runs inside the server.
- [ ] Health check path: `/health`.

## 3. Deploy order

1. Database.
2. Backend (the container applies migrations on start). Confirm `/health` returns OK and the logs show the migrations ran.
3. Set `NEXT_PUBLIC_API_URL` in Vercel, deploy the frontend (root directory `taskit_FE`).
4. Put the real frontend URL into `CORS_ORIGIN` and `APP_URL`, redeploy the backend.
5. Add the frontend URL to the Google OAuth authorised origins.

## 4. Smoke test on the live URL

- [ ] Sign up: the confirmation email arrives, its link opens the live app and confirms the account; signing in before confirming shows "Please confirm your email first".
- [ ] Forgot password: the reset email arrives, the new password works and the old one doesn't.
- [ ] Log in, log out, wrong password shows an error.
- [ ] Create a project, stages and tasks; drag a task between stages.
- [ ] Invite a member: the email arrives and the link opens the live app (not localhost).
- [ ] Flow diagram and whiteboard: draw, reload, content persists.
- [ ] Assistant: ask a project question, ask an off-topic one (gets the fixed reply), propose a change and approve it.
- [ ] Restart the backend while an approval is pending: it still resumes (checkpointer works).

## 5. Before sharing the link publicly

- Signups are verified by email, and sign-in, signup and email endpoints are rate limited per visitor (see below).
- [ ] tldraw shows a "Get a license for production" watermark; a license is needed for commercial use.
- [ ] Free-tier hosts sleep when idle (Render): the first request can take 30 to 60 seconds. Warn demo viewers or use a paid instance for client demos.
- [ ] Error monitoring (Sentry) and uptime check on `/health`.

## 6. Security built in

- **Email confirmation** before the first sign-in (Google accounts count as confirmed). Accounts that existed before this feature were marked as confirmed by the migration.
- **Password reset** by emailed link: valid 1 hour, works once, and signs the account out on every device.
- **Rate limits per visitor (IP):** sign-in 10 a minute; signup and the "send email" endpoints 5 per 15 minutes; everything else 300 a minute. Counts are kept in memory, which is right for a single backend instance; with several instances they would need a shared store (Redis).
- **The app trusts one proxy in front of it** (`trust proxy` = 1 in `main.ts`), which matches Render, Railway and most hosts. That is how it sees each visitor's real address. If the backend is ever exposed directly with no proxy, change it to `false`, or visitors could fake their address to dodge the limits.
- **Security headers** via `helmet`.

## 7. Moving to AWS later

Same image. App Runner or ECS Fargate for the container, RDS Postgres (direct endpoint), Secrets Manager for the variables above, SES for email, CloudWatch alarms. Vercel can keep serving the frontend.
