# Lingua path: install on your Android phone

The app is just static files. To install it as an app (offline, home-screen icon) it must be served over HTTPS.
Easiest free option:

## Option A: Netlify Drop (2 minutes, no account needed to try)
1. On a computer, unzip `lingua-path.zip`.
2. Go to https://app.netlify.com/drop and drag the `lingua` folder onto the page.
3. Open the link it gives you in **Chrome on your Android phone**.
4. Tap the "Install app on this device" button (or Chrome menu ⋮ → "Add to Home screen" / "Install app").

## Option B: GitHub Pages
1. Create a repository, upload the contents of the `lingua` folder.
2. Settings → Pages → Deploy from branch `main` / root.
3. Open `https://<you>.github.io/<repo>/` on your phone and install.

## Audio
The app uses your phone's text-to-speech. For Arabic sound on Android:
Settings → (System → Languages) → Text-to-speech output → Google engine → Install voice data → Arabic.

## Updating content
Edit `data/arabic.js` or `data/german.js`, then change `VERSION` in `sw.js` (e.g. `lingua-v3`) so the installed app picks up the change.

## Run locally on a computer
`python3 -m http.server` inside the folder, then open http://localhost:8000.

## Speaking exercises
They use Chrome's speech recognition and need the microphone. They work in the installed app (Option A or B),
not inside the Claude preview. Allow the microphone when Chrome asks, or turn them off in the app settings.
