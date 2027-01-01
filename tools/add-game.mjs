#!/usr/bin/env node
/**
 * YATIK'S DIRECTORY — add a game from the command line
 * ------------------------------------------------------------------
 * Copies a game folder (or .zip, or single .html file) into games/<slug>/,
 * writes game.json if the game doesn't bring one, rebuilds games.json,
 * and optionally commits + pushes to GitHub.
 *
 * Examples:
 *   node tools/add-game.mjs "C:\Games\Neon Snake" --title "Neon Snake" --tags "Arcade, Snake" --icon "🐍"
 *   node tools/add-game.mjs "C:\Games\neon-snake.zip" --push
 *   node tools/add-game.mjs "C:\Games\my-game\index.html" --slug my-game
 *
 * Flags:
 *   --slug <name>      folder name under games/ (default: from title/folder name)
 *   --title <text>     display title (default: prettified slug / folder name)
 *   --description <t>  short blurb shown on the card
 *   --tags "A, B"      comma-separated tags
 *   --icon "🎮"        emoji shown on the cover when there's no thumbnail
 *   --author <name>    creator credit (default: Yatik)
 *   --accent "#c6ff4a" card glow colour
 *   --thumbnail <file> cover image path inside the game folder
 *   --fullscreen       open the game straight into browser fullscreen on Play
 *   --push             git add + commit + push after building the catalog
 */
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, extname, join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const GAMES_DIR = join(ROOT, 'games');

const die = (msg) => {
  console.error(`\nERROR: ${msg}\n`);
  process.exit(1);
};

/* ---------- tiny argument parser ---------- */
function parseArgs(argv) {
  const opts = { tags: [], push: false };
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { positional.push(a); continue; }
    const key = a.slice(2);
    if (key === 'push' || key === 'fullscreen') { opts[key] = true; continue; }
    const val = argv[++i];
    if (val === undefined) die(`Missing value for --${key}`);
    opts[key] = val;
  }
  opts.path = positional[0];
  return opts;
}

const slugify = (text) =>
  String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const titleFromSlug = (slug) =>
  slug.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).trim();

function run(cmd, args, cwd = ROOT) {
  const res = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: false });
  return res.status === 0;
}

/* ---------- main ---------- */
const opts = parseArgs(process.argv.slice(2));
if (!opts.path) die('Give me a game folder, a .zip, or a single .html file. Example:\n  node tools/add-game.mjs "C:\\Games\\Neon Snake" --title "Neon Snake" --tags "Arcade"');

const srcPath = opts.path;
if (!existsSync(srcPath)) die(`Path not found: ${srcPath}`);
const srcStat = statSync(srcPath);

let tempDir = null;
let sourceDir = null;
let singleHtml = null;

try {
  const ext = extname(srcPath).toLowerCase();

  if (srcStat.isDirectory()) {
    sourceDir = srcPath;
  } else if (ext === '.zip') {
    tempDir = mkdtempSync(join(tmpdir(), 'yd-add-'));
    const ok = run('tar', ['-xf', srcPath, '-C', tempDir]);
    if (!ok) die('Could not unzip that file (Windows 10+ "tar" is required for .zip support). Unzip it yourself and pass the folder instead.');
    const top = readdirSync(tempDir, { withFileTypes: true }).filter((d) => d.name !== '__MACOSX');
    sourceDir = top.length === 1 && top[0].isDirectory() ? join(tempDir, top[0].name) : tempDir;
  } else if (ext === '.html' || ext === '.htm') {
    singleHtml = srcPath;
    if (!opts.title) opts.title = basename(srcPath, extname(srcPath));
  } else {
    die('Unsupported path. Give me a game folder, a .zip, or a single .html file.');
  }

  // slug + title
  let slug = slugify(opts.slug || opts.title || (sourceDir ? basename(sourceDir) : 'game'));
  if (!slug) die('Could not make a folder name from that. Pass --slug something-like-this.');
  const title = (opts.title || titleFromSlug(slug)).trim();

  const dest = join(GAMES_DIR, slug);
  if (existsSync(dest)) die(`games/${slug} already exists. Delete it first or pass a different --slug.`);
  mkdirSync(dest, { recursive: true });

  // copy files
  if (singleHtml) {
    cpSync(singleHtml, join(dest, 'index.html'));
  } else {
    cpSync(sourceDir, dest, { recursive: true });
    // unwrap a nested single top-level folder (common in zips)
    const entries = readdirSync(dest, { withFileTypes: true }).filter((d) => d.name !== '__MACOSX');
    if (entries.length === 1 && entries[0].isDirectory() && !existsSync(join(dest, 'index.html'))) {
      const inner = join(dest, entries[0].name);
      for (const f of readdirSync(inner)) renameSync(join(inner, f), join(dest, f));
      rmSync(inner, { recursive: true, force: true });
    }
  }

  // must have index.html at root
  if (!existsSync(join(dest, 'index.html'))) {
    rmSync(dest, { recursive: true, force: true });
    die('No index.html found at the top of the game folder. A game needs an index.html entry file (for zips, it must be in the zip\'s top folder or at its root).');
  }

  // metadata
  const metaPath = join(dest, 'game.json');
  if (existsSync(metaPath)) {
    console.log(`\n! games/${slug}/game.json already exists — keeping it as-is.`);
  } else {
    const tags = [...new Set(String(opts.tags || '').split(',').map((t) => t.trim()).filter(Boolean))].slice(0, 6);
    const meta = {
      title,
      description: opts.description || '',
      author: opts.author || 'Yatik',
      tags,
      icon: opts.icon || '',
    };
    if (opts.accent) meta.accent = opts.accent;
    if (opts.thumbnail) meta.thumbnail = opts.thumbnail;
    if (opts.fullscreen) meta.fullscreen = true;
    if (!meta.icon && !opts.thumbnail) delete meta.icon;
    writeFileSync(metaPath, JSON.stringify(meta, null, 2) + '\n', 'utf8');
  }

  // rebuild catalog
  console.log('');
  if (!run(process.execPath, [join(ROOT, 'tools', 'build-catalog.mjs')])) die('Catalog build failed.');

  console.log(`\n✓ Added "${title}" -> games/${slug}/\n`);

  if (opts.push) {
    run('git', ['add', '-A']);
    const committed = run('git', ['commit', '-m', `Add game: ${title}`]);
    if (!committed) console.log('! Nothing to commit (or git commit failed).');
    if (!run('git', ['push'])) die('git push failed — push manually with: git push');
    console.log('✓ Pushed. GitHub Pages updates in a minute or two.');
  } else {
    console.log('Next steps:\n  git add -A\n  git commit -m "Add game: ' + title + '"\n  git push');
  }
} finally {
  if (tempDir) rmSync(tempDir, { recursive: true, force: true });
}
