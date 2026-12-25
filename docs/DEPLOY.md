# Deploying the demo (Render + MongoDB Atlas, both free)

Same setup as the Twin project. About 20–30 minutes the first time.
You need: a GitHub account with this repository, a free [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) account,
a free [Render](https://render.com) account, and your Gemini API key.

---

## 1. Database: MongoDB Atlas

1. In Atlas, create a project, then **Create** a cluster and choose the free **M0** tier. A region near
   you (e.g. Mumbai) is fine.
2. **Database Access** → **Add New Database User**: choose a username and a long password.
   Give it "Read and write to any database". Write the password down: you need it in step 4.
3. **Network Access** → **Add IP Address** → **Allow access from anywhere** (`0.0.0.0/0`).
   Render's free services don't have a fixed IP address, so this is needed. The database user and
   password still protect it.
4. **Database** → **Connect** → **Drivers**. Copy the connection string. It looks like:

   ```
   mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```

   Put your password in place of `<password>`, and add the database name `coaching` after `.net/`:

   ```
   mongodb+srv://myuser:mypassword@cluster0.xxxxx.mongodb.net/coaching?retryWrites=true&w=majority
   ```

   This full string is your `MONGODB_URI`. Keep it private.

## 2. Put the demo data in the database (from your computer)

Render's free plan has no shell, so run the seed and the sample data once from your own computer,
pointed at Atlas. In the project folder:

```bash
npm install
```

On macOS / Linux / Git Bash:

```bash
MONGODB_URI="<your Atlas string>" SEED_COACH_PASSWORD="<coach password>" SEED_LEARNER_PASSWORD="<learner password>" npm run seed
```
```bash
MONGODB_URI="<your Atlas string>" npm run sample
```

On Windows PowerShell:

```powershell
$env:MONGODB_URI="<your Atlas string>"; $env:SEED_COACH_PASSWORD="<coach password>"; $env:SEED_LEARNER_PASSWORD="<learner password>"; npm run seed
```
```powershell
$env:MONGODB_URI="<your Atlas string>"; npm run sample
```

- **Choose your own passwords** (10+ characters). The demo ones in `.env.example` are public, so the
  seed script refuses them for any database that isn't on your computer.
- The logins are `coach@demo.local` and `b104@demo.local` (or set `SEED_COACH_EMAIL` / `SEED_LEARNER_EMAIL`).
  These are the logins you'll give reviewers.
- `npm run sample` dates everything relative to **today**. Run it again on the morning of a demo
  so the charts and "this week" look current. It only rebuilds B-104's data.

## 3. App: Render

1. In Render: **New** → **Blueprint** → connect GitHub → pick this repository.
   Render reads `render.yaml` and sets up one free web service.
2. It asks for the values marked "sync: false". Fill in:

   | Key | Value |
   |---|---|
   | `MONGODB_URI` | your Atlas string from step 1 |
   | `GEMINI_API_KEY` | your Gemini key |
   | `HELPLINE_NAME`, `HELPLINE_PHONE`, `HELPLINE_URL`, `HELPLINE_SOURCE_URL` | see "Helpline" below; leave empty until verified |

   `SESSION_SECRET` is generated for you. `NODE_ENV`, `GEMINI_MODEL` and `APP_TIMEZONE` are already set.
3. **Apply**. The first build takes a few minutes. When it says "Live", open the `.onrender.com` link.
4. Check `https://<your-app>.onrender.com/api/health`. It should show `{"ok":true,"db":"connected"}`.

Each push to `main` deploys again automatically.

### If you created a "Web Service" by hand instead of a Blueprint
That works too, but Render then knows nothing from `render.yaml`. Set these yourself:

| Setting | Value |
|---|---|
| Build command | `npm ci --omit=dev` |
| Start command | `npm start` |
| Health check path | `/api/health` |
| `NODE_ENV` | `production` |
| `SESSION_SECRET` | a long random string. Use Render's **Generate** button, or run `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `MONGODB_URI` | your Atlas string (ending in `.mongodb.net/coaching`) |
| `GEMINI_API_KEY` | your Gemini key |
| `GEMINI_MODEL` | `gemini-flash-lite-latest` (fast, more free requests) |
| `APP_TIMEZONE` | `Asia/Kolkata` |

Without `SESSION_SECRET` the app stops at start with "SESSION_SECRET must be set in production".

## 4. Helpline (before you share the link)

The Safety screen shows a helpline only from settings, and the spec says it must come from an
official source, never from memory. Open the official page (for India, the Ministry of Health and Family
Welfare's Tele-MANAS page), check the name and number there, and set in Render → your service → **Environment**:

- `HELPLINE_NAME`: the service name, as written on the official page
- `HELPLINE_PHONE`: the number, as written there
- `HELPLINE_URL`: (optional) its website
- `HELPLINE_SOURCE_URL`: the official page you checked it on

Save. Render restarts the app. Open the Safety screen to check it.

## 5. Things to know

- **Free Gemini quota is limited**: the app uses `gemini-flash-lite-latest` by default, which is fast and has a
  bigger free quota than `gemini-flash-latest`. When a model is busy or out of quota, the app switches to another
  and keeps working. If *every* model is out, learners see "We couldn't run the safety check just now" and nothing is saved until the AI is back (no text reaches the coach unchecked).
- **Each action uses**: a learner entry or rewrite 1 call (safety), Generate question 2 calls,
  each score 1 call per draft.
- **Render free services sleep** after about 15 minutes idle. The first page load after that takes
  around 30 seconds. Open the link a minute before you demo.
- **Learner signup is open**: anyone with the link can create a learner account (they go to the
  same coach). That's fine for a demo. There is no coach signup.
- **Logins only work over HTTPS** in production (the cookie is marked secure). The `.onrender.com`
  link is HTTPS, so this just works.

## 6. Test checklist after deploying

1. `/api/health` shows `connected`.
2. Learner (B-104): log in → check in → Your progress (charts, insight, traps caught).
3. Coach: log in → Queue shows B-104's waiting entry → Review shows the 5-section summary.
4. Highlight a line, pick a trap, write a notice line → **Save and generate question** → Approve screen.
5. Approve → as the learner, open the entry, rewrite → as the coach, Scores to check → confirm.
6. Coach → Learner dashboard: B-104.
7. Sign up a new learner → Consent screen first.
8. As a learner, write an entry with a crisis phrase → Safety screen; the coach sees "Paused for safety".
