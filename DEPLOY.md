# Deploying & sharing Personal Gym Coach (PWA)

The app is an installable **Progressive Web App**: no App Store, no APK
sideloading, no code signing. Testers open a link and install it to their home
screen. It then runs full-screen and **offline**, just like a native app.

> A PWA must be served over **HTTPS** (or `localhost`). Opening `index.html` from
> the file system works for a quick look but won't install or cache offline.

## Install on a phone (what your testers do)

- **Android (Chrome):** open the link → menu **⋮** → **Install app** / **Add to
  Home screen**.
- **iPhone/iPad (Safari — must be Safari):** open the link → **Share** → **Add to
  Home Screen**. (iOS only supports PWA install from Safari.)

The icon appears on the home screen; launching it opens the app full-screen.

## Option A — GitHub Pages (permanent, free, recommended)

Already wired up by the `gh` CLI. To (re)deploy after changes:

```bash
git add -A && git commit -m "update" && git push
```

Pages rebuilds in ~1 minute. The live URL is printed after the first deploy and is
also under **repo → Settings → Pages**.

To take it down: **Settings → Pages → Unpublish**, or delete the repo.

## Option B — Netlify Drop (no account needed for a quick share)

1. Zip the app files (everything except `gym-coach-design/` and the PRD):
   `index.html app.js styles.css manifest.webmanifest sw.js icons/`
2. Drag the folder onto <https://app.netlify.com/drop>.
3. You get an instant HTTPS link. (Free, but the random URL is public.)

## Option C — Vercel / Cloudflare Pages / Surge

Any static host works — there is no build step. Point it at the repo root (or the
files listed above). Example with Surge:

```bash
npx surge . your-name-gym-coach.surge.sh
```

## Option D — Instant temporary link from your Mac

For a quick test on your own phone on the same Wi-Fi, or a throwaway public link:

```bash
# same Wi-Fi (HTTP — installs won't work, but you can use it in the browser):
python3 -m http.server 8099        # then visit http://<your-mac-ip>:8099

# public HTTPS tunnel (installable), needs cloudflared (brew install cloudflared):
cloudflared tunnel --url http://localhost:8099
```

## Files that make it a PWA

| File | Role |
|------|------|
| `manifest.webmanifest` | App name, icons, colours, `display: standalone` |
| `sw.js` | Service worker — offline caching (PRD SES-7) |
| `icons/` | 192/512 + maskable + apple-touch icons |
| `index.html` | Manifest link, iOS meta tags, SW registration |

### Updating the app for installed testers
Bump `CACHE` in `sw.js` (e.g. `v2` → `v3`) when you change `app.js`/`styles.css`.
The new service worker takes over on next launch and clears the old cache.

## Why not a native APK / IPA?

- **iOS:** a shareable `.ipa` needs a paid Apple Developer account and
  ad-hoc/TestFlight distribution — iOS cannot be sideloaded like Android. A PWA
  installs on iPhone with none of that.
- **Android:** a debug `.apk` is possible (via Capacitor) but needs a JDK +
  Android SDK and still has to be sideloaded with "unknown sources". The PWA
  installs from the browser with one tap.

If you later want store-listed native apps, wrap this same web build with
[Capacitor](https://capacitorjs.com/) — the PWA assets become the native web layer
unchanged.
