# Retract — Game Discovery & Breaking News

A static web app for discovering new games and following official gaming news, with a scroll-driven "rip open" breaking-news ticket experience and an automatic official-source feed.

**Stack:** plain HTML5, CSS, vanilla JavaScript. No build step, no API keys.

## Simplest way to run

### Option A — double-click
Open `index.html` in this folder. (The live `feed.json` uses `fetch`, so use Option B to see the live feed from disk.)

### Option B — one command (recommended)
```bash
python -m http.server 8081
```
Then open **http://localhost:8081**.

Live hosted version: https://coderzrobotics2-spec.github.io/My-Project/retract/

## What happens when you open it
1. **Breaking** is the landing tab. Scroll to rip each ticket **sideways along the perforation** — the left stub and the right story half leave the screen together.
2. After the last ticket is ripped, Retract automatically enters the main menu (**Discover**).
3. Use the tabs: Discover, Breaking, News, Compare, Saved. Click **Rip open** on a ticket to read its structured details.
4. Every item has a **Read on official site** button linking to the original developer/publisher post.

## Official-source feed
- `sources.json` — official RSS/Atom feeds and Steam News app IDs (Xbox Wire, PlayStation Blog, ARC Raiders, Helldivers 2, Hades II, Marathon, GTA V, etc.).
- `scripts/build_feed.py` — fetches, normalizes, dedupes and writes `feed.json` (rolling archive, up to 120 items — nothing is deleted after 24 hours).
- `.github/workflows/update-feed.yml` — runs `python retract/scripts/build_feed.py` on `gh-pages` every 5 hours (`0 */5 * * *`) and commits `feed.json` when it changes.
- `app.js` — loads `feed.json` on start and polls while the page is open; falls back to the bundled demo data (`data.js`) if the feed is unavailable.

To add another official source, add an entry to `sources.json` and re-run the collector.

## Files
| File | Purpose |
| --- | --- |
| `index.html` | App shell and sections |
| `styles.css` | Theme, responsive layout, ticket rip halves |
| `data.js` | Demo games, news and fallback statement queue |
| `app.js` | Routing, rip animation, filters, compare/save, live feed |
| `sources.json` | Official source registry |
| `feed.json` | Generated live feed |
| `scripts/build_feed.py` | Official feed collector |
