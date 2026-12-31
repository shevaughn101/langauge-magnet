# Owner-Only Vercel Deployment & Lock Guide

This guide covers pushing the repository to GitHub, deploying to Vercel locked to **your Vercel account only** during vetting, verifying locked vs. unlocked behavior, and removing the temporary lock once you approve public launch.

---

## 1. Locking Architecture Overview

| Layer | Mechanism | Plan Requirement | Purpose |
| --- | --- | --- | --- |
| **Primary lock** | **Vercel Deployment Protection -> Vercel Authentication** | Included free on Hobby, Pro, Enterprise | Requires visitors to sign in with your authorized Vercel account before any protected HTML, JS, CSS, or API route is served. |
| **Optional defense-in-depth** | App-level gate (`OWNER_ONLY_LOCK=true` + `/api/owner-auth` HMAC-SHA256 `HttpOnly` cookie) | Works on all plans | Extra server-verified session check with zero secrets in client bundles. Fails closed if secrets are missing. |

> **Important Note on Password Protection:** Vercel's built-in **Password Protection** (shared text passcode at the edge) is a paid add-on on **Pro** (and included on Enterprise) and is **not available on the Hobby plan**. On Hobby, use **Vercel Authentication** (free, locks deployments to your Vercel account).

---

## 2. Push to GitHub

From the current workspace folder:

```bash
git init
git add .
git commit -m "Initial 60-day Spanish and trilingual transfer studio"
git branch -M main
git remote add origin https://github.com/<YOUR_USER>/<YOUR_REPO>.git
git push -u origin main
```

---

## 3. Deploy to Vercel

1. **Via Dashboard (recommended for first import):**
   - Open https://vercel.com/new and import your GitHub repository.
   - Framework Preset: **Vite** (auto-detected via `vercel.json`).
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Click **Deploy**.

2. **Via Vercel CLI (optional):**
   ```bash
   npm i -g vercel
   vercel login
   vercel
   vercel --prod
   ```

---

## 4. Enable Owner-Only Lock (Before Sharing Any URL)

### A. Primary Lock: Vercel Authentication (Recommended)
1. Go to your Vercel Project Dashboard -> **Settings** -> **Deployment Protection**.
2. Enable **Vercel Authentication**.
3. Set protection scope:
   - **Standard Protection:** Protects all Preview deployments (leaves production public).
   - **All Deployments (recommended during vetting):** Protects Preview **and** Production/custom-domain URLs so only your Vercel account can open the site.
4. Click **Save**.

### B. Optional Secondary Gate: `OWNER_ONLY_LOCK=true`
If you also want an application-level session gate:
1. Generate two strong random strings locally (never commit them):
   ```bash
   node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
2. In Vercel Project Dashboard -> **Settings** -> **Environment Variables**, add:
   - `OWNER_ONLY_LOCK` = `true`
   - `OWNER_ACCESS_KEY` = `<first random string>`
   - `OWNER_SESSION_SECRET` = `<second random string, min 16 chars>`
   - Apply to **Production** and **Preview**.
3. Redeploy so the serverless function picks up the new variables.

> **Security Guarantee:** None of these variables start with `VITE_`, so they are never embedded into the client-side JavaScript bundle. If `OWNER_ONLY_LOCK=true` is set without the two secret variables, `/api/owner-auth` fails closed with HTTP `503`.

---

## 5. Verify Locked vs. Unlocked Behavior

1. **Logged-out / Incognito Check:**
   - Open your production URL in an incognito window.
   - Expected with **Vercel Authentication = All Deployments**: redirected to the Vercel login screen; no app assets load.
   - Expected with **`OWNER_ONLY_LOCK=true`**: `GET /api/owner-auth` returns `{"allowed":false,"locked":true,"reason":"auth_required"}` and the app renders the Owner Access Required screen.
2. **Owner Check:**
   - Sign in with your Vercel account (and enter `OWNER_ACCESS_KEY` if enabled).
   - Verify **60-Day Spanish**, **Trilingual Studio**, and **Progress** load cleanly, audio plays, and lazy phase chunks load in DevTools Network tab.
3. **Header Check:**
   - Confirm `X-Robots-Tag: noindex, nofollow` and `X-Frame-Options: DENY` appear in response headers from `vercel.json`.

---

## 6. Unlock Public Access After Vetting

1. In Vercel -> **Settings** -> **Deployment Protection**, switch **Vercel Authentication** from **All Deployments** to **Standard Protection** (keeps previews private, opens production) or disable it entirely.
2. If you enabled the secondary app gate, set `OWNER_ONLY_LOCK=false` in Vercel Environment Variables (or remove all three `OWNER_*` variables) and redeploy.
3. Re-test in an incognito window to confirm public access works without prompting for login.
