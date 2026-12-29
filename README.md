# SocioHub

![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Flutter](https://img.shields.io/badge/Flutter-02569B?style=flat-square&logo=flutter&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-1C1C1C?style=flat-square&logo=supabase&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-0F172A?style=flat-square&logo=tailwindcss&logoColor=white)

**[Open the web app](https://socio-hub-eight.vercel.app)** · **[Download for Android](https://github.com/JeetP1711/socio-hub/releases/latest)**

Housing society management on **web + Android**, backed by one real-time Supabase (Postgres) database.
Change something on the web dashboard and every phone updates within a second, and the other way round.

```
supabase/   database: tables, security rules (RLS), functions, demo data
web/        React + Vite + Tailwind: 3D landing page and the full web app
mobile/     Flutter Android app (same database, same accounts)
.github/    GitHub Action that builds the APK
```

## What it does

| Module | Admin / committee | Resident | Guard |
| --- | --- | --- | --- |
| Dashboard | collections, dues, complaints, visitors, 6‑month chart | own dues and activity | gate counts |
| Maintenance | one‑tap monthly bills, late fees, record payments, CSV export | own bills, **Pay with UPI** | – |
| Visitors | full gate log | pre‑approve guests (6‑digit pass), allow / deny at gate | log entry/exit, check in by pass code |
| Helpdesk | status, priority, assignment, updates | raise, comment, rate the fix | – |
| Notices | post, pin, edit | read (live) | read |
| Amenities | add amenities | book slots (overlaps are blocked by the database) | – |
| Polls | create | vote once, live results | vote |
| Flats | bulk‑create blocks (e.g. 6 floors × 4 flats), owners, occupancy, custom maintenance | family members, vehicles of own flat | – |
| Residents | approve join requests, roles, assign flats | directory | directory |
| Expenses, Staff, Parking, Documents | manage | view | view |

Roles: `admin`, `committee`, `resident`, `guard`, `staff`. Every rule is enforced **inside Postgres** with row‑level security, so the web app and the Android app can never see more than they should.

## 1. Database (Supabase, free tier is enough)

1. Create a project at [supabase.com](https://supabase.com/dashboard).
2. **SQL Editor** → run these files in order:
   `supabase/migrations/0001_schema.sql`, `0002_logic_and_security.sql`, `0003_demo_seed.sql`.
3. **Authentication → URL configuration**: set Site URL to your web URL (e.g. `https://socio-hub-eight.vercel.app`).
   For quick testing you can turn off “Confirm email” under Authentication → Providers → Email.
4. **Project Settings → API**: copy the Project URL and the anon / publishable key.

## 2. Web app

```bash
cd web
cp .env.example .env      # paste VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm install
npm run dev               # http://localhost:5173
```

Deploy on **Vercel**: import the repo and add the two `VITE_…` env vars. The root `vercel.json` builds `web/` and handles SPA routing, so no Root Directory change is needed.

First run: sign up → **Create a society** → on the dashboard press **Load demo data** to see every screen filled in (72 flats, 6 months of bills and payments, complaints, visitors, polls…). Use a fresh society for real data.

## 3. Android app (Flutter)

```bash
cd mobile
flutter pub get
flutter run --dart-define=SUPABASE_URL=https://xxxx.supabase.co --dart-define=SUPABASE_ANON_KEY=eyJ...
flutter build apk --release --dart-define=SUPABASE_URL=... --dart-define=SUPABASE_ANON_KEY=...
```

**APK without installing Android Studio:** push this repo to GitHub, add repo secrets `SUPABASE_URL` and `SUPABASE_ANON_KEY` (Settings → Secrets and variables → Actions), and optionally a variable `WEB_URL`. The **Android APK** workflow builds on every push to `main` (download it from the run’s Artifacts). Push a tag like `v1.0.0` and it also publishes a GitHub Release with `SocioHub.apk`, which is where the landing page’s *Download APK* button points.

The release build is signed with the debug key, which is fine for sideloading. Before the Play Store, create an upload keystore and add a `signingConfigs.release` in `mobile/android/app/build.gradle.kts`.

## How live sync works

Both apps subscribe to Supabase Realtime (`postgres_changes`) filtered by `society_id` and re‑fetch the affected list when a row changes. Tables published for realtime are listed at the end of `0002_logic_and_security.sql`.

## Credits

Animations in `web/src/components/reactbits` are from [React Bits](https://reactbits.dev) by David Haz (MIT + Commons Clause). The 3D scene uses three.js via React Three Fiber.

---

Built by [Jeet Patel](https://github.com/JeetP1711)
