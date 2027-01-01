# YATIK'S DIRECTORY

**Play in browser:** https://yatikdev99.github.io/yatiks-directory/

A browser game hub. Every game lives in `games/<slug>/` as plain static files and is playable instantly in the browser — no downloads, no installs. The directory home page lists all games, with search, tag filters, and a fullscreen in-page player.

---

## Play

Open **https://yatikdev99.github.io/yatiks-directory/** and press play on any game.

- Games open in a built-in fullscreen player (press `Esc` or **Back** to leave).
- **Open in new tab** launches the raw game page.
- **Fullscreen** (or the `F` key while a game is open) expands the game.

## Upload a game

A game is just a folder inside `games/` with an `index.html` at its root:

```
games/
└── my-game/
    ├── index.html      ← required (entry point, works as a plain static site)
    ├── game.json       ← optional metadata (title, description, tags…)
    ├── thumb.png       ← optional cover image
    └── ...             ← any css / js / images / audio your game needs
```

### Option A — one command (recommended)

From the repo folder (needs Node.js 18+):

```powershell
# Add a whole folder of game files
node tools/add-game.mjs "C:\path\to\my-game" --title "My Game" --description "Short blurb." --tags "Arcade, 3D" --icon "🎮"

# Or add a .zip — it is unzipped for you
node tools/add-game.mjs "C:\path\to\my-game.zip" --title "My Game" --tags "Arcade"

# Or a single self-contained .html file
node tools/add-game.mjs "C:\path\to\my-game.html" --slug my-game --tags "Puzzle"

# Add --push to commit and publish in one go
node tools/add-game.mjs "C:\path\to\my-game" --title "My Game" --push
```

On Windows you can also use `tools\add-game.cmd` with the same flags. The folder name under `games/` is generated from the title unless you pass `--slug my-game`.

The script copies the files into `games/<slug>/`, writes `game.json` if the folder doesn't already have one, and rebuilds `games.json`. Then publish:

```powershell
git add -A
git commit -m "Add My Game"
git push
```

### Option B — upload through GitHub's website

1. Open the repo → `games/` → **Add file → Upload files**.
2. Drag in a **folder** (or create `games/<slug>/` and upload its files, making sure `index.html` is at the top of that folder).
3. Open `games/<slug>/game.json` (create it if missing) and fill in the metadata.
4. Run the catalog rebuild locally (`node tools/build-catalog.mjs`) and push, **or** edit `games.json` by hand on GitHub to add the entry.

> GitHub Pages serves the repo statically. The catalog (`games.json`) is built locally, so after adding, removing, or renaming a game folder, run `node tools/build-catalog.mjs` and commit the updated `games.json` so the home page shows it.

### `game.json` format

All fields are optional. If the file is missing, the folder name becomes the title and everything else uses defaults.

```json
{
  "title": "My Game",
  "description": "One or two sentences shown on the card.",
  "author": "Yatik",
  "tags": ["Arcade", "Multiplayer"],
  "icon": "🎮",
  "thumbnail": "thumb.png",
  "accent": "#c6ff4a",
  "order": 1
}
```

| Field | What it does |
| --- | --- |
| `title` | Name shown on the card (default: prettified folder name). |
| `description` | Short blurb under the title (max ~220 chars). |
| `author` | Creator credit (default: `Yatik`). |
| `tags` | Up to 6 labels used for the filter chips and search. |
| `icon` | Emoji/glyph shown on the cover when there is no `thumbnail`. |
| `thumbnail` | Path (inside the game folder) to a cover image, e.g. `thumb.png`. |
| `accent` | Hex color for the card glow (`#rrggbb`). Auto-picked if omitted. |
| `fullscreen` | `true` makes the game open straight into browser fullscreen when Play is pressed. |
| `order` | Lower numbers appear first (default `999`, ties sorted A–Z). |

For games that should always open fullscreen, add `"fullscreen": true` to `game.json` (or pass `--fullscreen` to `tools/add-game.mjs`).

### Tips for games to work in the browser

- Use **relative paths only** (`./style.css`, `assets/player.png`) — the game is served from `games/<slug>/`, not from the site root.
- If your game was built for a different base path (e.g. Vite's default `/assets/...`), rebuild it with a **relative base** (`base: './'` in `vite.config.js`) before uploading.
- Keep the entry file named `index.html`.
- Single-file HTML games (everything inline) work perfectly — drop them in as `games/<slug>/index.html`.
- External CDNs are fine, but bundling libraries locally makes games work offline too.
- Don't upload huge files (> 100 MB per file is rejected by GitHub; keep repos small — GitHub recommends staying under 1 GB).

## Remove or rename a game

Delete/rename the folder under `games/`, run `node tools/build-catalog.mjs`, commit and push.

## Project structure

```
.
├── index.html                  # Directory home page (launcher)
├── css/style.css               # Site styles
├── js/app.js                   # Catalog, search, filters, in-page player
├── games.json                  # Auto-generated catalog (do not edit by hand)
├── games/                      # ← your games live here (one folder per game)
├── tools/
│   ├── build-catalog.mjs       # Scans games/ and rebuilds games.json
│   ├── add-game.mjs            # Helper: add a folder / zip / html as a game
│   └── add-game.cmd            # Windows shortcut for add-game.mjs
└── .nojekyll                   # Tells GitHub Pages to serve files as-is
```

## Update the catalog manually

```bash
node tools/build-catalog.mjs
```

Requires Node.js 18+. No dependencies to install.

## Hosting

Hosted free on **GitHub Pages** from the `main` branch (root folder). Every push to `main` goes live automatically within a minute or two.

---

Built by **Yatik**.
