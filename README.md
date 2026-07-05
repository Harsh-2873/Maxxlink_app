# AutoGear — Daily Allowance App

## 1. Firebase Setup (one-time, free)

1. Go to https://console.firebase.google.com and sign in with any Google account.
2. Click **Add project** → give it a name (e.g. `autogear-da`) → finish creating it.
3. Inside the project, click the **Web (`</>`) icon** to register a new web app. Give it any nickname → Register app.
4. Firebase will show you a `firebaseConfig` object. Copy it.
5. Open `src/firebase.js` in this project and paste your values into the `firebaseConfig` object (replacing the placeholders).
6. In the left sidebar go to **Build → Firestore Database → Create database**. Choose **Start in test mode** → pick any region → Enable.

That's it — your database is ready and free.

## 2. Run locally (optional, to test before deploying)

```
npm install
npm run dev
```

## 3. Deploy to Netlify

**Option A — Drag & drop (fastest, no git needed)**
```
npm install
npm run build
```
This creates a `dist` folder. Go to https://app.netlify.com → "Add new site" → "Deploy manually" → drag the `dist` folder in.

**Option B — Connect a Git repo (auto-deploys on every push)**
1. Push this whole folder to a GitHub repo.
2. Netlify → "Add new site" → "Import an existing project" → pick the repo.
3. Build command: `npm run build`, Publish directory: `dist` (already set in `netlify.toml`).

## Notes

- First login: `ADMIN` / `admin123`
- All data (employees, rates, claims) is stored in your Firestore database, shared across every device that opens the site.
- Firestore's free tier (Spark plan) is generous — fine for an internal team app.
- Test mode security rules expire after 30 days. Before that, tighten your Firestore rules (Build → Firestore Database → Rules) so random people on the internet can't read/write your data.

## 4. Turn the deployed site into an installable APK (no Android Studio needed)

1. Make sure your Netlify site is live (e.g. `https://your-site.netlify.app`) — it must be HTTPS, which Netlify gives by default.
2. Go to https://www.pwabuilder.com
3. Paste your live Netlify URL and click **Start**.
4. It will scan the site (manifest + service worker are already included in this project) and show a report. Once it shows a green/good score, click **Package for stores**.
5. Choose **Android**.
6. Leave the defaults (or set your own package name like `com.autogear.app`) and click **Generate**.
7. It builds the Android package on PWABuilder's servers and gives you a downloadable `.apk` (or `.aab`) — no Android Studio, no local build tools required.
8. Transfer that `.apk` to any Android phone and install it (enable "Install from unknown sources" if prompted) — or share it with your team directly.

