# RepayIntel — Render Deployment Guide

Deploy the Spring Boot backend and PostgreSQL database on [Render](https://render.com).

---

## 1. Create PostgreSQL Database

1. Go to **Render Dashboard** → **New** → **PostgreSQL**
2. Configure:
   - **Name:** `repayintel-db`
   - **Database:** `credilink`
   - **User:** `credilink_user`
   - **Region:** Pick closest to your users (e.g. Oregon for US, Frankfurt for EU/Africa)
   - **Plan:** Starter ($7/mo) for testing, Standard ($20/mo) for production
3. Click **Create Database**
4. Once created, copy the **Internal Database URL** from the database dashboard — it looks like:
   ```
   postgresql://credilink_user:PASSWORD@dpg-xxxxx-a.oregon-postgres.render.com/credilink
   ```
   You'll use this as `DATABASE_URL` in the next step.

> **Note:** The Internal URL only works between Render services in the same region. For local access or external tools, use the **External Database URL** instead.

---

## 2. Create the Web Service (Backend)

1. Go to **Render Dashboard** → **New** → **Web Service**
2. Connect your GitHub/GitLab repository
3. Configure:

| Setting | Value |
|---------|-------|
| **Name** | `repayintel-api` |
| **Region** | Same region as your database |
| **Branch** | `main` |
| **Root Directory** | `backend` |
| **Runtime** | `Docker` (recommended) or `Java` |
| **Build Command** (if Java runtime) | `./gradlew bootJar` |
| **Start Command** (if Java runtime) | `java -jar build/libs/credilink-0.0.1-SNAPSHOT.jar` |
| **Plan** | Starter ($7/mo) or Standard ($25/mo) |

---

## 3. Add a Dockerfile (if using Docker runtime)

If you choose the Docker runtime (recommended for consistency), create this file:

**`backend/Dockerfile`**

```dockerfile
FROM eclipse-temurin:17-jdk-alpine AS build
WORKDIR /app
COPY . .
RUN ./gradlew bootJar --no-daemon

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
COPY --from=build /app/build/libs/*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
```

> Render auto-detects the Dockerfile in the root directory specified.

---

## 4. Set Environment Variables

In the Render web service dashboard, go to **Environment** → **Add Environment Variable** and add:

### Required

| Variable | Value | Notes |
|----------|-------|-------|
| `DATABASE_URL` | `jdbc:postgresql://...` | **Prepend `jdbc:`** to the Internal Database URL from step 1 |
| `JWT_SECRET` | (generate a random 64-char string) | `openssl rand -base64 48` |
| `ENCRYPTION_KEY` | (generate a random 32-char string) | `openssl rand -base64 24` |
| `FRONTEND_URL` | `https://repayintel.com` | Your frontend domain |
| `MAIL_USERNAME` | Your SMTP email | e.g. `noreply@repayintel.com` |
| `MAIL_PASSWORD` | Your SMTP app password | Gmail: use an [App Password](https://myaccount.google.com/apppasswords) |

### Optional

| Variable | Value | Notes |
|----------|-------|-------|
| `MAIL_HOST` | `smtp.gmail.com` | Default works for Gmail |
| `MAIL_PORT` | `587` | Default works for Gmail |
| `JWT_EXPIRY_MS` | `900000` | 15 minutes (default) |
| `GOOGLE_CLIENT_ID` | Your Google OAuth client ID | For Google Sign-In |
| `YOCO_SECRET_KEY` | Your YOCO secret key | From YOCO dashboard |
| `YOCO_WEBHOOK_SECRET` | Your YOCO webhook secret | From YOCO dashboard |

### Important: DATABASE_URL Format

Render gives you a PostgreSQL URL like:
```
postgresql://user:pass@host/dbname
```

Spring Boot needs the JDBC prefix:
```
jdbc:postgresql://user:pass@host/dbname
```

Make sure to add `jdbc:` at the beginning.

---

## 5. Attach a Persistent Disk (File Uploads)

Render's filesystem is **ephemeral** — files written to disk are lost on every deploy or restart. Since RepayIntel stores uploads locally (KYC documents, payment proofs, agreements, task attachments), you need a persistent disk.

1. In the web service dashboard → **Disks** → **Add Disk**
2. Configure:

| Setting | Value |
|---------|-------|
| **Name** | `uploads` |
| **Mount Path** | `/data/uploads` |
| **Size** | 1 GB (expand later as needed) |

3. Add the environment variable:

| Variable | Value |
|----------|-------|
| `FILE_STORAGE_PATH` | `/data/uploads` |

4. The app reads this via `app.file-storage.path` in `application.yml`

> **Limitations:** Persistent disks are tied to a single instance — you cannot scale horizontally. For multi-instance production, migrate to cloud object storage (S3, Cloudflare R2, or Supabase Storage).

---

## 6. Configure Health Check

In the web service settings:

- **Health Check Path:** `/actuator/health`
- This endpoint is already public in `SecurityConfig.kt`

Render will use this to know when your service is ready and to restart it if it becomes unhealthy.

---

## 7. Deploy

1. Click **Manual Deploy** → **Deploy latest commit** (or push to your branch for auto-deploy)
2. Watch the logs — you should see:
   ```
   Flyway: migrating from V39 to V41
   Started CrediLinkApplication in X seconds
   ```
3. Test the API:
   ```
   curl https://repayintel-api.onrender.com/actuator/health
   # Expected: {"status":"UP"}
   ```

---

## 8. Set Up YOCO Webhook (if using billing)

1. Go to [YOCO Developer Dashboard](https://developer.yoco.com)
2. Navigate to **Webhooks** → **Add Endpoint**
3. Set URL to: `https://repayintel-api.onrender.com/api/v1/billing/webhook`
4. Select events: `checkout.completed`, `payment.succeeded`, `payment.failed`
5. Copy the webhook signing secret and add it as `YOCO_WEBHOOK_SECRET` in Render env vars

---

## 9. Custom Domain (Optional)

1. In Render web service → **Settings** → **Custom Domains**
2. Add your domain: e.g. `api.repayintel.com`
3. Add the DNS records Render provides to your domain registrar:
   - **CNAME:** `api.repayintel.com` → `repayintel-api.onrender.com`
4. Render auto-provisions an SSL certificate

---

## Troubleshooting

### App crashes on startup

- Check logs for `Flyway migration failed` — usually means DATABASE_URL is wrong or DB is unreachable
- Verify DATABASE_URL has the `jdbc:` prefix
- Ensure the database and web service are in the **same Render region**

### Database connection refused

- Use the **Internal** URL (not External) for service-to-service communication
- Confirm the database is in status **Available** on the Render dashboard

### Emails not sending

- Gmail requires an **App Password** (not your regular password) if 2FA is enabled
- Check that `MAIL_USERNAME` and `MAIL_PASSWORD` are set correctly
- Check application logs for SMTP errors

### Slow cold starts

- Render Starter plan spins down after 15 minutes of inactivity
- First request after spin-down takes 30-60s (JVM startup + Flyway)
- Upgrade to Standard plan for always-on instances, or set up a health check ping with [UptimeRobot](https://uptimerobot.com) (free) to keep the service warm

---

## Cost Summary

| Resource | Plan | Cost |
|----------|------|------|
| PostgreSQL | Starter | $7/mo |
| Web Service (API) | Starter | $7/mo |
| **Total** | | **$14/mo** |

For production, upgrade to Standard plans ($20 + $25 = $45/mo) for better performance and no cold starts.
