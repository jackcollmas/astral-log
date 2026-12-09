# Astral Log

A space / fever-dream themed **Progressive Web App** for logging astral projection (AP) attempts — a faster, structured replacement for keeping a manual text journal.

Everything is stored **on your device only** (browser `localStorage`). No server, no account, works offline.

## Features

- **Fast structured logging** — attempt number, date, result, rating and the log, without typing everything line by line.
- **Two-session sleep tracking** — log the first sleep and the attempt session separately; the awake gap and each session's length are derived automatically.
- **Custom-built controls** — themed number stepper, calendar date picker and hour/minute/AM-PM time pickers (no default browser widgets).
- **Attempt auto-numbering** — the next attempt defaults to the last one logged + 1.
- **Entries list** — search, sort (newest/oldest), and 7-at-a-time paging with a **View more** button.
- **Field notes** — a quick reference card based on your own best-time patterns, plus a dedicated [Exit Protocol](protocol.html) page.
- **Export / Import** — JSON backups, with backward-compatible `.txt` import.
- **Offline-first & installable** — service worker caching and an install button that disappears once the app is installed.

## Getting started

Open `index.html` directly, or serve it locally:

```powershell
python -m http.server 8000
```

Then visit <http://localhost:8000>.

### Install as an app

Open the site in a Chromium-based browser and click **Install** (shown only when the browser offers installation). Once installed, the button is hidden automatically.

> A local server is required for installation and the service worker — `file://` won't work.

## Project structure

| File | Purpose |
| --- | --- |
| `index.html` | Main app shell (form, entries, field notes) |
| `protocol.html` | Full exit protocol reference |
| `styles.css` | Theme, custom scrollbars, custom pickers |
| `app.js` | All application logic |
| `sw.js` | Service worker (offline cache) |
| `manifest.webmanifest` | PWA manifest |
| `icons/` | App icons |

## Data & backup

Entries are saved in `localStorage` under the key `astral-log-entries-v1`.

- **Export** downloads a JSON backup (`astral-log-backup-<date>.json`).
- **Import** restores a JSON backup, and also accepts the older plain-text format.

Because data lives in the browser, clearing site data (or uninstalling the app) will remove your entries — keep an exported backup somewhere safe.

## Notes

`logs.txt` and `import-logs.json` are personal source material and are git-ignored.
