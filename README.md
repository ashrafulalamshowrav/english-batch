# Showrav Sir’s English Batch — React + Vite + Supabase

Student, attendance, exam, fee and class-diary management for teachers.
Cloud database (Supabase Postgres) with Google sign-in, Row Level Security, installable PWA, ready for Vercel.

> **Status:** the code bundles cleanly (checked with esbuild), but it has **not** been run against a live
> Supabase project by its author. Follow the steps below and test once with a few dummy students before
> moving your real data. If something fails, the browser console and the Supabase *Logs* page show the cause.

## What is in the app (all features of the original artifact)

Dashboard (totals, per-batch counts, today’s attendance, recent exams, attendance alerts, top/weak students) ·
Students (add/edit/delete, search, filters, sort, profile, call & WhatsApp buttons, bulk add, CSV import/export, private notes) ·
Batches (create, rename/merge everywhere, delete empty) · Attendance (P/A, mark all, edit any date, monthly sheet, class diary, absent list, WhatsApp to guardian) ·
Exams (create/edit/delete, marks table, taken/not taken, grades, statistics, pass rate, trend) ·
Fees (month-wise Paid/Due, amounts, per-student fee, due list, WhatsApp reminder) ·
Reports (monthly/weekly attendance, batch comparison, per-student, exams, print/PDF, CSV) ·
Settings (names, defaults, grading, pass mark, colours, low-attendance limit, backup/restore, PIN lock) ·
Google sign-in · PWA install · responsive layout (bottom tabs on phones, top tabs on tablets/desktop).

Not carried over (they were never in the offline app either): Excel `.xlsx` export, biometric lock, batch archive/transfer screen.
Moving a student to another batch = edit the student and change the batch; their history stays.

## Project layout

```
index.html            vite.config.js (PWA)      vercel.json
package.json          .env.example              supabase/schema.sql   <- run once in Supabase
public/               icons (192, 512, svg)
src/
  main.jsx  App.jsx   app shell, auth gate, PIN lock, navigation
  store.jsx           all database reads/writes (supabase-js), loading & error handling
  ui.jsx              dialogs, modals, toasts
  lib/                supabase.js · utils.js · calc.js (attendance/exam/fee maths) · legacy.js (old-backup converter)
  components/         StudentForm · Profile · modals · ContactButtons
  pages/              Login · Home · Students · Attendance · Exams · Fees · Reports · Settings
```

## Security model (read this once)

* The browser only ever contains the **anon (public) key**. Never put the `service_role` key in this project,
  in Vercel env vars starting with `VITE_`, or in Git. Anything starting with `VITE_` is public.
* Every table has **Row Level Security** with one policy: `owner_id = auth.uid()`. `owner_id` is filled automatically
  by the database (`default auth.uid()`), so a signed-in teacher can only read or change their own rows, and the
  logged-out `anon` role has no table access at all. Database triggers also stop a row from linking to another account’s student/exam.
* The app data is **not** kept in localStorage. (supabase-js keeps only your login session token there, which is how Supabase auth works.)
* The PIN lock is a convenience screen (stored as a SHA-256 hash in your settings). Google sign-in is the real protection.
* Anyone with a Google account can create their own account on your deployment and will see only their own (empty) data.
  To restrict sign-ups to yourself: Supabase → Authentication → Sign In / Providers → turn **off** “Allow new users to sign up”
  *after* you have signed in once yourself.

## Step-by-step setup

### 1. Create the Supabase project
1. Go to https://supabase.com → **New project** (free plan is enough). Choose a region near you and a strong database password.
2. **SQL Editor → New query** → paste the whole file `supabase/schema.sql` → **Run**. You should see “Success”.
3. **Project Settings → API**: copy the **Project URL** and the **anon public** key (NOT service_role).

### 2. Turn on Google sign-in
1. https://console.cloud.google.com → create/select a project → **APIs & Services → OAuth consent screen** → External → fill app name & your email → save.
2. **Credentials → Create credentials → OAuth client ID → Web application**.
   * Authorized redirect URI: `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback` (shown in Supabase under Authentication → Providers → Google).
3. Copy the **Client ID** and **Client secret**.
4. Supabase → **Authentication → Sign In / Providers → Google** → enable → paste both → Save.
   (The Google client secret lives only inside Supabase, never in this code.)

### 3. Run locally (optional but recommended)
```bash
npm install
cp .env.example .env        # then edit .env: paste your URL and anon key
npm run dev                 # http://localhost:5173
```
In Supabase → **Authentication → URL Configuration**, add `http://localhost:5173` to **Redirect URLs**.

### 4. Put the code on GitHub
Create a GitHub repository and push this folder (`.env` is git-ignored, so your keys stay private).

### 5. Deploy on Vercel
1. https://vercel.com → **Add New → Project** → import the GitHub repo. Framework preset: **Vite** (auto-detected).
2. **Environment Variables**: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the anon key only).
3. **Deploy**. You get a URL such as `https://your-app.vercel.app`.
4. Back in Supabase → **Authentication → URL Configuration**: set **Site URL** to your Vercel URL and add it (and `https://your-app.vercel.app/**`) to **Redirect URLs**.
5. Open the Vercel URL and press **Continue with Google**. (Any later push to GitHub redeploys automatically.)

### 6. Install on Android (PWA)
Open the Vercel URL in **Chrome** → ⋮ menu → **Install app** (or **Add to Home screen**). It opens full-screen like an app.
Data lives in the cloud, so signing in on any other phone or computer shows the same data.

### 7. Move your old offline data
In the old app: **Settings → Create backup → Copy**, paste the text into a file named `old-backup.json`.
In the new app: **Settings → Restore / import old backup** → choose that file → confirm.
Students, attendance, exams, marks, fees, diary and settings are converted. (This replaces whatever is currently in the cloud, so do it first.)

## Backups
* Cloud: Supabase keeps your database; on the free plan there are no point-in-time backups, so also use…
* **Settings → Download backup** (JSON of everything). Restore with the same screen. Do this regularly.

## Limits and honest notes
* Needs internet to load and save data. The PWA caches the app shell only, not your records.
* Lists load fully into memory (paged 1000 rows at a time), which is fine for hundreds of students and years of attendance.
* Supabase free projects pause after a week of no use; opening the Supabase dashboard and pressing *Restore* wakes them.
* Browsers may block `wa.me` links inside strict in-app browsers; open the site in Chrome.

## Troubleshooting
| Symptom | Fix |
|---|---|
| “Setup needed” screen | Env vars missing in `.env` / Vercel; redeploy after adding them. |
| “Could not load data … relation does not exist” | `supabase/schema.sql` was not run. |
| Google login returns to the login page | Redirect URL / Site URL not added in Supabase (step 5.4) or wrong Google redirect URI (step 2.2). |
| “Permission denied. Please sign in again.” | Session expired; sign out and in. |
