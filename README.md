# Swarr website

Marketing site for **Swarr**, a free, open-source music player for **Android** (Android only: no iOS, Windows, TV or Wear OS content).
Vite + React + TypeScript, deployed on Vercel. No analytics, no trackers, fonts are bundled (no Google Fonts requests).

## What lives where
| Path | What |
|---|---|
| `src/site.config.ts` | **Central config**: releases repo, source repo, APK name, min Android, developer name and portfolio link |
| `src/App.tsx` | All page sections (hero, features, icons, install, releases, FAQ, footer) |
| `src/lib/releases.ts` | Loads GitHub releases (API route first, direct GitHub fallback) and turns notes into safe text blocks |
| `api/releases.js` | Vercel function: cached releases + star count. Repo from `GITHUB_REPO` (default in file); optional `GITHUB_TOKEN` |
| `public/privacy/index.html` | Privacy policy (written from what the current app really does) |
| `scripts/make_brand_assets.py` | Regenerates favicons + share card from `public/logo.svg` (needs Pillow) |

## Run / build / test
```sh
npm install
npm run dev        # http://localhost:3000  (release list falls back to GitHub directly in dev)
npm run build      # type-check + production build into dist/
npm test           # 23 tests: release parsing and states, page content, API route
```

## Deploy (Vercel)
Import the repo; Vercel detects Vite. Optional environment variables:
- `VITE_SITE_URL` = your site address (e.g. `https://swarr.vercel.app`). When set, the build adds the canonical URL, absolute Open Graph image and `sitemap.xml`.
- `GITHUB_TOKEN` = a GitHub token with no scopes, only to avoid API rate limits (server side only).
- `GITHUB_REPO` = `owner/name` if releases move to another repository.

## How a new release shows up
Publish a GitHub Release on `prxshxnt-dev/Swarr-v1.4.2` with the APK attached as `swarr.prashant.apk`
(tag `v` + versionName, e.g. `v1.4.11`). The site shows it within ~5 minutes: version, date, notes, size and the download button.
The "Download for Android" button also works before the first release because it points at `releases/latest/download/swarr.prashant.apk`.

## Things to know
- **No screenshots yet.** The old site showed Audify screenshots; none of that applies to Swarr, so there is no gallery. Add real Swarr screenshots later.
- **Privacy page is truthful for the current app build**, which still contains Firebase Analytics/Crashlytics from Echo Music. If you switch those off in a future build, update the "Crash reports and usage statistics" section (and the matching FAQ answer).
- Swarr is based on Echo Music (GPL-3.0). The footer and FAQ keep that credit; keep them.
