#!/usr/bin/env node
/**
 * YATIK'S DIRECTORY — catalog builder
 * ------------------------------------------------------------------
 * Scans  games/<slug>/  and rebuilds  games.json  from every folder
 * that contains an index.html. Metadata is read from an optional
 * games/<slug>/game.json  (see README.md for the format).
 *
 * Usage:  node tools/build-catalog.mjs
 * No dependencies. Run it after adding / editing / removing a game.
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const GAMES_DIR = join(ROOT, 'games');
const OUT_FILE = join(ROOT, 'games.json');

const ACCENTS = ['#c6ff4a', '#5eead4', '#a78bfa', '#fb7185', '#fbbf24', '#38bdf8', '#f472b6', '#4ade80', '#fb923c'];

const slugFromName = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const titleFromSlug = (slug) =>
  slug.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).trim();

const isHex = (v) => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.trim());
const accentFor = (slug) => {
  let h = 0;
  for (const ch of slug) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return ACCENTS[h % ACCENTS.length];
};

function readMeta(slug) {
  const dir = join(GAMES_DIR, slug);
  let meta = {};
  const metaFile = join(dir, 'game.json');
  if (existsSync(metaFile)) {
    try {
      meta = JSON.parse(readFileSync(metaFile, 'utf8').replace(/^\uFEFF/, ''));
      if (!meta || typeof meta !== 'object' || Array.isArray(meta)) meta = {};
    } catch (err) {
      console.warn(`  ! games/${slug}/game.json is not valid JSON (${err.message}) — using defaults`);
      meta = {};
    }
  }

  const pickFile = (field) => {
    if (typeof meta[field] !== 'string' || !meta[field].trim()) return null;
    const rel = meta[field].trim().replace(/^\.?\//, '');
    const abs = join(dir, ...rel.split('/'));
    if (!abs.startsWith(dir)) return null; // no path traversal
    return existsSync(abs) && statSync(abs).isFile() ? `games/${slug}/${rel}` : null;
  };

  const tags = Array.isArray(meta.tags)
    ? [...new Set(meta.tags.map((t) => String(t).trim()).filter(Boolean))].slice(0, 6)
    : [];

  return {
    slug,
    title: typeof meta.title === 'string' && meta.title.trim() ? meta.title.trim().slice(0, 60) : titleFromSlug(slug),
    description: typeof meta.description === 'string' ? meta.description.trim().slice(0, 220) : '',
    author: typeof meta.author === 'string' && meta.author.trim() ? meta.author.trim().slice(0, 40) : 'Yatik',
    tags,
    icon: typeof meta.icon === 'string' && meta.icon.trim() ? [...meta.icon.trim()].slice(0, 3).join('') : '',
    thumbnail: pickFile('thumbnail'),
    accent: isHex(meta.accent) ? meta.accent.trim().toLowerCase() : accentFor(slug),
    fullscreen: meta.fullscreen === true,
    path: `games/${slug}/`,
    _order: Number.isFinite(Number(meta.order)) && meta.order !== '' ? Number(meta.order) : 999,
  };
}

function main() {
  let slugs = [];
  if (existsSync(GAMES_DIR)) {
    slugs = readdirSync(GAMES_DIR, { withFileTypes: true })
      .filter((d) => d.isDirectory() && !d.name.startsWith('.') && !d.name.startsWith('_'))
      .map((d) => d.name)
      .filter((slug) => /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(slug))
      .filter((slug) => existsSync(join(GAMES_DIR, slug, 'index.html')));
  }

  const games = slugs
    .map(readMeta)
    .sort((a, b) => a._order - b._order || a.title.localeCompare(b.title))
    .map(({ _order, ...game }) => ({ ...game, slug: slugFromName(game.slug) || game.slug }));

  // de-duplicate slugs (e.g. "My_Game" and "my-game")
  const seen = new Set();
  const unique = games.filter((g) => (seen.has(g.slug) ? false : (seen.add(g.slug), true)));

  const catalog = {
    name: "YATIK'S DIRECTORY",
    updated: new Date().toISOString(),
    count: unique.length,
    games: unique,
  };

  writeFileSync(OUT_FILE, JSON.stringify(catalog, null, 2) + '\n', 'utf8');
  console.log(`Catalog rebuilt: ${unique.length} game${unique.length === 1 ? '' : 's'} -> games.json`);
  for (const g of unique) console.log(`  - ${g.slug}: ${g.title}${g.tags.length ? ` [${g.tags.join(', ')}]` : ''}`);
}

main();
