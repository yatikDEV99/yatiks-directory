/* ==========================================================================
   YATIK'S DIRECTORY — launcher logic
   Loads games.json, renders the catalog, and plays games in a fullscreen
   in-page frame. Hash route:  #play/<slug>
   ========================================================================== */
(() => {
  'use strict';

  const REPO_URL = 'https://github.com/yatikDEV99/yatiks-directory';
  const FALLBACK_ACCENT = '#c6ff4a';

  const $ = (id) => document.getElementById(id);

  const els = {
    gameCount: $('gameCount'),
    search: $('search'),
    tags: $('tags'),
    grid: $('grid'),
    resultCount: $('resultCount'),
    resultHint: $('resultHint'),
    empty: $('empty'),
    emptyTitle: $('emptyTitle'),
    emptyText: $('emptyText'),
    clearFilters: $('clearFilters'),
    loadError: $('loadError'),
    player: $('player'),
    playerFrame: $('playerFrame'),
    playerTitle: $('playerTitle'),
    playerClose: $('playerClose'),
    playerFullscreen: $('playerFullscreen'),
    playerNewTab: $('playerNewTab'),
  };

  const state = {
    games: [],
    query: '',
    tag: 'All',
    activeSlug: null,
    lastFocus: null,
  };

  /* ------------------------------------------------------------------ */
  /* Helpers                                                             */
  /* ------------------------------------------------------------------ */

  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const playHash = (slug) => `#play/${encodeURIComponent(slug)}`;
  const isPlayHash = (hash) => /^#play\/[^/]+$/.test(hash);

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  /* ------------------------------------------------------------------ */
  /* Catalog                                                             */
  /* ------------------------------------------------------------------ */

  async function loadCatalog() {
    try {
      const res = await fetch('games.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.games = Array.isArray(data.games) ? data.games.filter((g) => g && g.slug && g.title) : [];
    } catch (err) {
      console.error('[YATIK\'S DIRECTORY] Could not load games.json:', err);
      els.loadError.hidden = false;
      els.resultCount.textContent = '';
      updateCountPill();
      return false;
    }
    updateCountPill();
    buildTags();
    return true;
  }

  function updateCountPill() {
    const n = state.games.length;
    els.gameCount.textContent = plural(n, 'game', 'games');
  }

  function collectTags() {
    const counts = new Map();
    for (const game of state.games) {
      for (const tag of game.tags || []) counts.set(tag, (counts.get(tag) || 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([tag]) => tag);
  }

  function buildTags() {
    const tags = ['All', ...collectTags()];
    if (!tags.includes(state.tag)) state.tag = 'All';
    els.tags.replaceChildren(
      ...tags.map((tag) => {
        const btn = el('button', 'tag-chip', tag === 'All' ? 'All games' : tag);
        btn.type = 'button';
        btn.dataset.tag = tag;
        btn.setAttribute('aria-pressed', String(tag === state.tag));
        return btn;
      })
    );
  }

  function syncTagChips() {
    for (const chip of els.tags.children) {
      chip.setAttribute('aria-pressed', String(chip.dataset.tag === state.tag));
    }
  }

  function filteredGames() {
    const words = state.query.split(/\s+/).filter(Boolean);
    return state.games.filter((game) => {
      if (state.tag !== 'All' && !(game.tags || []).includes(state.tag)) return false;
      if (!words.length) return true;
      const haystack = [game.title, game.description, game.author, game.slug, ...(game.tags || [])]
        .join(' ')
        .toLowerCase();
      return words.every((w) => haystack.includes(w));
    });
  }

  /* ------------------------------------------------------------------ */
  /* Rendering                                                           */
  /* ------------------------------------------------------------------ */

  function coverGlyph(game) {
    if (game.icon) return el('span', 'cover-glyph', game.icon);
    const initial = (game.title || '?').trim().charAt(0).toUpperCase();
    return el('span', 'cover-glyph is-letter', initial);
  }

  function buildCard(game, index) {
    const card = el('article', 'card');
    card.style.setProperty('--accent', game.accent || FALLBACK_ACCENT);
    card.style.setProperty('--i', String(Math.min(index, 12)));

    // Cover (click = play)
    const cover = el('a', 'card-cover');
    cover.href = playHash(game.slug);
    cover.setAttribute('aria-label', `Play ${game.title}`);
    if (game.thumbnail) {
      const img = document.createElement('img');
      img.src = game.thumbnail;
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.addEventListener('error', () => {
        img.remove();
        cover.prepend(coverGlyph(game));
      });
      cover.append(img);
    } else {
      cover.append(coverGlyph(game));
    }
    cover.append(el('span', 'play-fab', '▶'));

    // Body
    const body = el('div', 'card-body');

    const meta = el('div', 'card-meta');
    meta.append(el('span', 'by', `by ${game.author || 'Yatik'}`));
    body.append(meta);

    const title = el('h3', 'card-title');
    const titleLink = el('a', '', game.title);
    titleLink.href = playHash(game.slug);
    title.append(titleLink);
    body.append(title);

    const desc = el('p', `card-desc${game.description ? '' : ' is-empty'}`, game.description || '');
    body.append(desc);

    const foot = el('div', 'card-foot');
    const tagRow = el('div', 'card-tags');
    for (const tag of (game.tags || []).slice(0, 3)) tagRow.append(el('span', 'mini-tag', tag));
    const openLink = el('a', 'card-open', '↗');
    openLink.href = game.path || `games/${game.slug}/`;
    openLink.target = '_blank';
    openLink.rel = 'noopener';
    openLink.title = 'Open in a new tab';
    openLink.setAttribute('aria-label', `Open ${game.title} in a new tab`);
    foot.append(tagRow, openLink);
    body.append(foot);

    card.append(cover, body);
    return card;
  }

  function render() {
    const visible = filteredGames();
    els.grid.replaceChildren(...visible.map(buildCard));

    const total = state.games.length;
    els.resultCount.textContent = visible.length
      ? `Showing ${visible.length} of ${plural(total, 'game', 'games')}`
      : '';

    const filtersOn = state.query !== '' || state.tag !== 'All';
    els.resultHint.textContent = filtersOn && visible.length ? 'Filters on' : '';

    const isEmptyCatalog = total === 0;
    const noMatches = total > 0 && visible.length === 0;

    els.empty.hidden = !(isEmptyCatalog || noMatches);
    if (isEmptyCatalog) {
      els.emptyTitle.textContent = 'No games here yet';
      els.emptyText.textContent = 'New games are on the way. Check back soon — or head to the GitHub repo and drop one in games/.';
      els.clearFilters.hidden = true;
      $('emptyRepoLink').hidden = false;
    } else if (noMatches) {
      els.emptyTitle.textContent = 'No games match';
      els.emptyText.textContent = 'Try a different search or clear the filters to see everything.';
      els.clearFilters.hidden = false;
      $('emptyRepoLink').hidden = true;
    }
  }

  /* ------------------------------------------------------------------ */
  /* Player overlay                                                      */
  /* ------------------------------------------------------------------ */

  function openPlayer(game) {
    if (state.activeSlug === game.slug && !els.player.hidden) return;
    state.activeSlug = game.slug;

    if (!els.player.hidden) {
      // switching games while the player is already open
      els.playerFrame.src = game.path;
    } else {
      state.lastFocus = document.activeElement;
      els.playerFrame.src = game.path;
      els.player.hidden = false;
      document.body.classList.add('playing');
      els.playerClose.focus({ preventScroll: true });
    }

    els.player.style.setProperty('--accent', game.accent || FALLBACK_ACCENT);
    els.playerTitle.textContent = game.title;
    els.playerFrame.title = `${game.title} — game player`;
    els.playerNewTab.href = game.path || `games/${game.slug}/`;
    document.title = `${game.title} — YATIK'S DIRECTORY`;
  }

  function closePlayerUI() {
    if (els.player.hidden) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    els.player.hidden = true;
    els.playerFrame.src = 'about:blank';
    document.body.classList.remove('playing');
    state.activeSlug = null;
    document.title = "YATIK'S DIRECTORY — Play browser games";
    if (state.lastFocus && typeof state.lastFocus.focus === 'function') {
      state.lastFocus.focus({ preventScroll: true });
    }
    state.lastFocus = null;
  }

  function openBySlug(slug) {
    const game = state.games.find((g) => g.slug === slug);
    if (game) openPlayer(game);
    else closePlayerUI();
  }

  function applyLocation() {
    const hash = location.hash;
    if (!isPlayHash(hash)) {
      closePlayerUI();
      return;
    }
    let slug = '';
    try { slug = decodeURIComponent(hash.slice('#play/'.length)); } catch { /* ignore */ }
    openBySlug(slug);
  }

  function playFromEvent(e) {
    const link = e.target.closest('a[href^="#play/"]');
    if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    let slug = '';
    try { slug = decodeURIComponent(link.getAttribute('href').slice('#play/'.length)); } catch { return; }
    state.lastFocus = link;
    history.pushState({ play: slug }, '', link.getAttribute('href'));
    openBySlug(slug);

    // Games flagged "fullscreen": true in game.json launch straight into
    // browser fullscreen. This runs inside the click gesture, which is
    // required for requestFullscreen() to be allowed.
    const game = state.games.find((g) => g.slug === slug);
    if (game && game.fullscreen) {
      try {
        if (!document.fullscreenElement && els.playerFrame.requestFullscreen) {
          els.playerFrame.requestFullscreen().catch(() => {});
        }
      } catch { /* fullscreen not available — the player still fills the window */ }
    }
  }

  function closePlayer() {
    if (history.state && history.state.play) history.back();
    else {
      history.replaceState(null, '', location.pathname + location.search);
      closePlayerUI();
    }
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (els.playerFrame.requestFullscreen) await els.playerFrame.requestFullscreen();
      else if (els.playerFrame.contentWindow) els.playerFrame.contentWindow.focus();
    } catch (err) {
      console.warn('[YATIK\'S DIRECTORY] Fullscreen not available:', err);
    }
  }

  function syncFullscreenLabel() {
    const on = Boolean(document.fullscreenElement);
    const label = els.playerFullscreen.querySelector('.btn-label');
    if (label) label.textContent = on ? 'Exit fullscreen' : 'Fullscreen';
    els.playerFullscreen.title = on ? 'Exit fullscreen' : 'Fullscreen';
  }

  /* ------------------------------------------------------------------ */
  /* Events                                                              */
  /* ------------------------------------------------------------------ */

  function wireEvents() {
    // Static links to the repo
    for (const id of ['repoLink', 'footerRepoLink', 'emptyRepoLink']) {
      const link = $(id);
      if (link) link.href = REPO_URL;
    }

    // Play / open links inside the grid
    els.grid.addEventListener('click', playFromEvent);

    // Tag filters
    els.tags.addEventListener('click', (e) => {
      const chip = e.target.closest('.tag-chip');
      if (!chip) return;
      state.tag = chip.dataset.tag || 'All';
      syncTagChips();
      render();
    });

    // Search
    els.search.addEventListener('input', () => {
      state.query = els.search.value.trim().toLowerCase();
      render();
    });

    // Clear filters
    els.clearFilters.addEventListener('click', () => {
      state.query = '';
      state.tag = 'All';
      els.search.value = '';
      syncTagChips();
      render();
      els.search.focus();
    });

    // Player controls
    els.playerClose.addEventListener('click', closePlayer);
    els.playerFullscreen.addEventListener('click', toggleFullscreen);
    document.addEventListener('fullscreenchange', syncFullscreenLabel);

    // Browser back / forward
    window.addEventListener('popstate', applyLocation);

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      const target = e.target;
      const typing = target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (e.key === '/' && !typing && els.player.hidden) {
        e.preventDefault();
        els.search.focus();
        els.search.select();
        return;
      }

      if (e.key === 'Escape' && !els.player.hidden && !document.fullscreenElement) {
        e.preventDefault();
        closePlayer();
        return;
      }

      if (e.key.toLowerCase() === 'f' && !typing && !els.player.hidden && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggleFullscreen();
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Boot                                                                */
  /* ------------------------------------------------------------------ */

  async function init() {
    wireEvents();
    const ok = await loadCatalog();
    if (ok) {
      render();
      applyLocation();
    }
  }

  init();
})();
