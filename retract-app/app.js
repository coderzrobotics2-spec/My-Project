/* ============================================
   RETRACT app
   ============================================ */
(function () {
  'use strict';

  var GAMES = window.RETRACT_GAMES || [];
  var NEWS = window.RETRACT_NEWS || [];
  var DEV_STATEMENTS = window.RETRACT_STATEMENTS || []; // fallback/demo queue
  var SAVED_KEY = 'retract_saved_v1';
  var COMPARE_KEY = 'retract_compare_v1';
  var SEEN_KEY = 'retract_seen_news_v1';
  var LIVE_KEY = 'retract_live_v1';
  var FEED_URL = 'feed.json';
  var FEED_POLL_MS = 5 * 60 * 1000; // poll every 5 min while open; feed itself is refreshed every 5h by collector
  var feedState = { loaded: false, lastUpdatedAt: null, timer: null, seenIds: {} };

  var state = {
    tab: 'discover',
    search: '',
    genre: 'all',
    platform: 'all',
    status: 'all',
    sort: 'newest',
    grid: 'grid',
    newsFilter: 'all',
    breakingFilter: 'all',
    saved: loadJSON(SAVED_KEY, []),
    compare: loadJSON(COMPARE_KEY, []),
    openTicket: null,
    lastSeenNews: loadJSON(SEEN_KEY, null),
    liveStatements: loadJSON(LIVE_KEY, true),
    autoCursor: loadJSON('retract_stmt_cursor_v1', 0),
    autoTimer: null,
    bootTime: Date.now()
  };

  function loadJSON(key, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key));
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function save() {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(state.saved));
      localStorage.setItem(COMPARE_KEY, JSON.stringify(state.compare));
      localStorage.setItem(SEEN_KEY, JSON.stringify(state.lastSeenNews || {}));
      localStorage.setItem(LIVE_KEY, JSON.stringify(!!state.liveStatements));
      localStorage.setItem('retract_stmt_cursor_v1', JSON.stringify(state.autoCursor || 0));
    } catch (e) { /* ignore */ }
  }

  function $(id) { return document.getElementById(id); }
  function q(sel, root) { return (root || document).querySelector(sel); }
  function qa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sourceDomain(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
  }

  function isOfficialItem(n) {
    if (!n) return false;
    if (n.sourceUrl) return true;
    var facts = n.facts || {};
    return /official/i.test(String(facts['Source type'] || '')) || /feed/i.test(String(facts['Source type'] || ''));
  }

  function fmtDate(iso) {
    if (!iso) return '';
    var d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  function shortDate(iso) {
    if (!iso) return '';
    var d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  function byId(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function isSaved(id) { return state.saved.indexOf(id) !== -1; }
  function isCompared(id) { return state.compare.indexOf(id) !== -1; }

  function toast(msg) {
    var wrap = $('toastWrap');
    if (!wrap) return;
    var el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = '<span class="toast-dot" aria-hidden="true"></span><span>' + esc(msg) + '</span>';
    wrap.appendChild(el);
    setTimeout(function () {
      el.classList.add('is-leaving');
      setTimeout(function () { el.remove(); }, 220);
    }, 2200);
  }

  /* -------------------- clock -------------------- */
  function updateClock() {
    var el = $('liveClock');
    if (!el) return;
    var d = new Date();
    var hh = String(d.getUTCHours()).padStart(2, '0');
    var mm = String(d.getUTCMinutes()).padStart(2, '0');
    el.textContent = hh + ':' + mm + ' UTC';
  }

  /* -------------------- tabs / routing -------------------- */
  function setTab(tab, opts) {
    state.tab = tab;
    qa('.nav-tab[data-tab]').forEach(function (b) {
      var on = b.getAttribute('data-tab') === tab;
      b.classList.toggle('is-active', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    qa('.mobile-nav-link[data-tab]').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-tab') === tab);
    });
    qa('.view[data-view]').forEach(function (v) {
      v.classList.toggle('is-active', v.getAttribute('data-view') === tab);
    });
    closeMobileNav();
    if (!opts || !opts.noHash) {
      try { history.replaceState(null, '', '#' + tab); } catch (e) { location.hash = '#' + tab; }
    }
    if (tab === 'saved') renderSaved();
    if (tab === 'compare') renderCompare();
    if (tab === 'breaking') { renderBreaking(); requestAnimationFrame(function(){ syncRipCardHeights(); applyRipProgress(); }); }
    if (tab === 'news') renderNews();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function readHash() {
    var h = (location.hash || '').replace('#', '').toLowerCase();
    var allowed = { discover: 1, breaking: 1, news: 1, compare: 1, saved: 1 };
    return allowed[h] ? h : 'breaking';
  }

  function closeMobileNav() {
    var nav = $('mobileNav');
    var btn = $('mobileNavToggle');
    if (nav) { nav.classList.remove('is-open'); nav.hidden = true; }
    if (btn) { btn.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-label', 'Open menu'); }
  }
  function toggleMobileNav() {
    var nav = $('mobileNav');
    var btn = $('mobileNavToggle');
    if (!nav || !btn) return;
    var open = !nav.classList.contains('is-open');
    nav.classList.toggle('is-open', open);
    nav.hidden = !open;
    btn.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  /* -------------------- games: filter/sort/render -------------------- */
  function getFilteredGames() {
    var list = GAMES.slice();
    var qv = state.search.trim().toLowerCase();
    if (qv) {
      list = list.filter(function (g) {
        var hay = (g.title + ' ' + g.developer + ' ' + g.genreLabel + ' ' + (g.tags || []).join(' ')).toLowerCase();
        return hay.indexOf(qv) !== -1;
      });
    }
    if (state.genre !== 'all') list = list.filter(function (g) { return g.genre === state.genre; });
    if (state.platform !== 'all') {
      list = list.filter(function (g) {
        return (g.platforms || []).some(function (p) { return p.toLowerCase() === state.platform; });
      });
    }
    if (state.status !== 'all') list = list.filter(function (g) { return g.status === state.status; });

    list.sort(function (a, b) {
      if (state.sort === 'rating') return (b.score || 0) - (a.score || 0);
      if (state.sort === 'hype') return (b.hype || 0) - (a.hype || 0);
      if (state.sort === 'az') return a.title.localeCompare(b.title);
      // newest
      return (b.releaseDate || '').localeCompare(a.releaseDate || '');
    });
    return list;
  }

  function platformTag(p) {
    return '<span class="platform-tag">' + esc(p) + '</span>';
  }

  function gameCard(g) {
    var saved = isSaved(g.id);
    var compared = isCompared(g.id);
    var score = g.score ? String(g.score) : '—';
    var scoreClass = g.score ? '' : ' muted';
    var statusClass = g.status === 'released' ? 'released' : 'upcoming';
    var statusLabel = g.status === 'released' ? 'Out now' : 'Upcoming';
    return '<article class="game-card" data-game-id="' + esc(g.id) + '" tabindex="0" role="button" aria-label="Open ' + esc(g.title) + ' details">' +
      '<div class="card-media">' +
        '<img src="' + esc(g.thumb) + '" alt="' + esc(g.title) + ' cover art" loading="lazy">' +
        '<div class="card-media-overlay"></div>' +
        '<div class="card-badges">' +
          '<span class="badge badge-status ' + statusClass + '">' + statusLabel + '</span>' +
          '<span class="badge badge-score' + scoreClass + '">' + score + '</span>' +
        '</div>' +
        '<button class="card-save' + (saved ? ' is-saved' : '') + '" data-save-id="' + esc(g.id) + '" aria-label="' + (saved ? 'Remove from saved' : 'Save game') + '" aria-pressed="' + (saved ? 'true' : 'false') + '">' +
          '<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M12 4 13.8 8.6 19 9.3 15.1 13 16.3 18 12 15.2 7.7 18 8.9 13 5 9.3 10.2 8.6z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>' +
        '</button>' +
      '</div>' +
      '<div class="card-body">' +
        '<div class="card-topline">' +
          '<span class="card-genre">' + esc(g.genreLabel) + '</span>' +
          '<span class="card-date">' + esc(g.releaseLabel) + '</span>' +
        '</div>' +
        '<h3 class="card-title">' + esc(g.title) + '</h3>' +
        '<p class="card-dev">' + esc(g.developer) + '</p>' +
        '<p class="card-desc">' + esc(g.desc) + '</p>' +
        '<div class="card-platforms">' + (g.platforms || []).map(platformTag).join('') + '</div>' +
        '<div class="card-footer">' +
          '<div class="card-hype">' +
            '<span class="card-hype-label">Hype</span>' +
            '<div class="hype-bar" aria-hidden="true"><div class="hype-fill" style="width:' + esc(g.hype) + '%"></div></div>' +
            '<span class="card-hype-val">' + esc(g.hype) + '</span>' +
          '</div>' +
          '<button class="card-compare-btn' + (compared ? ' in-compare' : '') + '" data-compare-id="' + esc(g.id) + '">' + (compared ? 'In compare' : '+ Compare') + '</button>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function renderGames() {
    var list = getFilteredGames();
    var grid = $('gameGrid');
    var empty = $('gamesEmpty');
    var count = $('resultsCount');
    if (count) count.textContent = String(list.length);
    if (!grid) return;
    grid.classList.toggle('list-view', state.grid === 'list');
    if (!list.length) {
      grid.innerHTML = '';
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;
    grid.innerHTML = list.map(gameCard).join('');
  }

  function setChipActive(containerId, attr, value) {
    var c = $(containerId);
    if (!c) return;
    qa('.chip[' + attr + ']', c).forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute(attr) === value);
    });
  }

  function clearFilters() {
    state.search = '';
    state.genre = 'all';
    state.platform = 'all';
    state.status = 'all';
    state.sort = 'newest';
    var s = $('gameSearch'); if (s) s.value = '';
    var sort = $('sortSelect'); if (sort) sort.value = 'newest';
    setChipActive('genreChips', 'data-genre', 'all');
    setChipActive('platformChips', 'data-platform', 'all');
    setChipActive('statusChips', 'data-status', 'all');
    renderGames();
  }
  /* -------------------- saved -------------------- */
  function toggleSave(id, silent) {
    var g = byId(GAMES, id);
    if (!g) return;
    var idx = state.saved.indexOf(id);
    if (idx === -1) {
      state.saved.unshift(id);
      if (!silent) toast('Saved "' + g.title + '" to your list.');
    } else {
      state.saved.splice(idx, 1);
      if (!silent) toast('Removed "' + g.title + '" from saved.');
    }
    save();
    syncSaveUI(id);
    renderSaved();
  }

  function syncSaveUI(id) {
    var on = isSaved(id);
    qa('[data-save-id="' + cssEscape(id) + '"]').forEach(function (btn) {
      btn.classList.toggle('is-saved', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.setAttribute('aria-label', (on ? 'Remove from saved: ' : 'Save game: ') + (byId(GAMES, id) || {}).title);
    });
    var drawerBtn = $('drawerSaveBtn');
    var drawerLabel = $('drawerSaveLabel');
    if (drawerBtn && drawerBtn.getAttribute('data-save-id') === id) {
      drawerBtn.classList.toggle('is-saved', on);
      if (drawerLabel) drawerLabel.textContent = on ? 'Saved to list' : 'Save to list';
    }
    updateCounts();
  }

  function renderSaved() {
    var body = $('savedBody');
    var empty = $('savedEmpty');
    var list = state.saved.map(function (id) { return byId(GAMES, id); }).filter(Boolean);
    if (empty) empty.hidden = list.length > 0;
    if (!body) return;
    if (!list.length) { body.innerHTML = ''; return; }
    body.innerHTML = list.map(gameCard).join('');
  }

  /* -------------------- compare -------------------- */
  function addToCompare(id, silent) {
    var g = byId(GAMES, id);
    if (!g) return;
    if (isCompared(id)) {
      if (!silent) toast('"' + g.title + '" is already in compare.');
      return;
    }
    if (state.compare.length >= 2) {
      // replace second slot
      state.compare[1] = id;
      if (!silent) toast('Compare updated: "' + g.title + '" set as Game B.');
    } else {
      state.compare.push(id);
      if (!silent) toast('Added "' + g.title + '" to compare.');
    }
    save();
    syncCompareUI();
    renderCompare();
    if (state.compare.length === 2 && !silent) {
      // optionally nudge
    }
  }

  function removeFromCompare(id) {
    state.compare = state.compare.filter(function (x) { return x !== id; });
    save();
    syncCompareUI();
    renderCompare();
  }

  function syncCompareUI() {
    qa('[data-compare-id]').forEach(function (btn) {
      var id = btn.getAttribute('data-compare-id');
      var on = isCompared(id);
      btn.classList.toggle('in-compare', on);
      btn.textContent = on ? 'In compare' : '+ Compare';
    });
    var a = $('compareA');
    var b = $('compareB');
    if (a) a.value = state.compare[0] || '';
    if (b) b.value = state.compare[1] || '';
    updateCounts();
  }

  function renderCompareSelects() {
    var a = $('compareA');
    var b = $('compareB');
    if (!a || !b) return;
    var opts = '<option value="">Select a game...</option>' + GAMES.slice().sort(function (x,y){ return x.title.localeCompare(y.title); }).map(function (g) {
      return '<option value="' + esc(g.id) + '">' + esc(g.title) + '</option>';
    }).join('');
    a.innerHTML = opts;
    b.innerHTML = opts;
    a.value = state.compare[0] || '';
    b.value = state.compare[1] || '';
  }

  function renderCompare() {
    var body = $('compareBody');
    if (!body) return;
    var a = byId(GAMES, state.compare[0]);
    var b = byId(GAMES, state.compare[1]);
    renderCompareSelects();

    if (!a && !b) {
      body.innerHTML = '<div class="compare-empty">' +
        '<div class="compare-empty-art" aria-hidden="true"><span class="cea-left"></span><span class="cea-vs">VS</span><span class="cea-right"></span></div>' +
        '<h3>Choose two games to compare.</h3>' +
        '<p>Use the selectors above, or hit <strong>Compare</strong> on any game card in Discover.</p>' +
      '</div>';
      return;
    }

    function colHead(g, side) {
      if (!g) {
        return '<div class="compare-col compare-col-head-empty ' + side + '"><span>Select a game</span></div>';
      }
      return '<div class="compare-col ' + side + '">' +
        '<span class="compare-col-label">' + (side === 'is-a' ? 'GAME A' : 'GAME B') + '</span>' +
        '<img class="compare-col-img" src="' + esc(g.thumb) + '" alt="' + esc(g.title) + '">' +
        '<div class="compare-col-shade"></div>' +
        '<div class="compare-col-info">' +
          '<h3 class="compare-col-title">' + esc(g.title) + '</h3>' +
          '<p class="compare-col-dev">' + esc(g.developer) + '</p>' +
        '</div>' +
      '</div>';
    }

    function row(label, valA, valB, type) {
      var aHtml = (type === 'score') ? ('<strong>' + esc(valA) + '</strong>') : valA;
      var bHtml = (type === 'score') ? ('<strong>' + esc(valB) + '</strong>') : valB;
      return '<div class="compare-row">' +
        '<div class="compare-row-label">' + esc(label) + '</div>' +
        '<div class="compare-row-value">' + aHtml + '</div>' +
        '<div class="compare-row-value is-b">' + bHtml + '</div>' +
      '</div>';
    }

    function plat(g) {
      if (!g) return '<span class="card-dev">—</span>';
      return (g.platforms || []).map(platformTag).join('');
    }
    function safe(g, key, fallback) {
      if (!g) return '—';
      return g[key] == null || g[key] === '' ? (fallback || '—') : esc(g[key]);
    }

    var rows = '';
    rows += row('Score', a ? (a.score || '—') : '—', b ? (b.score || '—') : '—', 'score');
    rows += row('Hype', a ? a.hype + '/100' : '—', b ? b.hype + '/100' : '—');
    rows += row('Genre', safe(a,'genreLabel'), safe(b,'genreLabel'));
    rows += row('Release', safe(a,'releaseLabel'), safe(b,'releaseLabel'));
    rows += row('Price', safe(a,'price'), safe(b,'price'));
    rows += row('Platforms', plat(a), plat(b));
    rows += row('Modes', safe(a,'modes'), safe(b,'modes'));
    rows += row('Developer', safe(a,'developer'), safe(b,'developer'));
    rows += row('Publisher', safe(a,'publisher'), safe(b,'publisher'));

    body.innerHTML =
      '<div class="compare-table">' +
        '<div class="compare-cols">' +
          '<div class="compare-col-head-empty"><span>Side by side</span></div>' +
          colHead(a, 'is-a') +
          colHead(b, 'is-b') +
        '</div>' +
        rows +
      '</div>' +
      '<p class="compare-note">Scores are editorial sample scores for this demo. Hype is a community-interest index (0–100).</p>';
  }
  /* -------------------- dev statements / auto feed -------------------- */
  function normalizeNewsItem(n) {
    n._ts = n._ts || Date.parse(n.date || '') || 0;
    return n;
  }

  function isStatement(n) { return n && (n.type === 'statement' || n.category === 'statement'); }

  function getStatements() {
    return NEWS.filter(isStatement).sort(function (a,b) { return (b.date || '').localeCompare(a.date || ''); });
  }

  function markAllSeen() {
    var seen = {};
    NEWS.forEach(function (n) { seen[n.id] = true; });
    state.lastSeenNews = seen;
    save();
  }

  function markWireNew() {
    // keep count/UI in sync after bulk feed merge
    updateAutoFeedUI();
  }

  function isNewItem(n) {
    // First visit: seed as seen (don't blast "NEW" on everything). New items added after boot are "new".
    if (!state.lastSeenNews) return false;
    return !state.lastSeenNews[n.id];
  }

  function unseenStatementCount() {
    if (!state.lastSeenNews) return 0;
    var c = 0;
    NEWS.forEach(function (n) { if (isStatement(n) && !state.lastSeenNews[n.id]) c++; });
    return c;
  }

  function updateAutoFeedUI() {
    var sub = $('autoFeedSub');
    var count = $('autoFeedCount');
    var toggle = $('autoFeedToggle');
    var label = $('autoFeedToggleLabel');
    var n = unseenStatementCount();
    if (count) count.textContent = n + ' new';
    if (sub) {
      if (!state.liveStatements) sub.textContent = 'Auto feed paused. Official updates will appear when you go live.';
      else if (n > 0) sub.textContent = n + ' new official update' + (n === 1 ? '' : 's') + ' landed. Rip the ticket, then open the official source for full details.';
      else if (feedState.loaded) {
        var fresh = feedState.lastUpdatedAt ? (' Last checked ' + fmtDate(feedState.lastUpdatedAt.slice(0,10)) + '.') : '';
        sub.innerHTML = 'Listening for official game/developer posts. Auto-collected every 5 hours.' + fresh + ' <span class="feed-demo-note">Links open the official source.</span>';
      } else {
        sub.innerHTML = 'Listening for official developer statements. <span class="feed-demo-note">(Demo fallback until live feed loads)</span>';
      }
    }
    if (toggle) {
      toggle.classList.toggle('paused', !state.liveStatements);
      toggle.setAttribute('aria-pressed', state.liveStatements ? 'true' : 'false');
    }
    if (label) label.textContent = state.liveStatements ? 'Live' : 'Paused';
  }

  function ingestStatement(item) {
    if (!item || !item.id) return false;
    if (byId(NEWS, item.id)) return false;
    normalizeNewsItem(item);
    NEWS.unshift(item); // newest first
    // mark as unseen (unless first-visit seeding mode)
    if (state.lastSeenNews) {
      // leave unseen
    }
    renderBreaking();
    renderNews();
    updateCounts();
    updateAutoFeedUI();
    toast('New dev statement: ' + (item.source || 'Developer'));
    // subtle: if on breaking tab and filter hides it, nudge
    if (state.tab !== 'breaking' && state.tab !== 'news') {
      // keep it quiet; count updates are enough
    }
    return true;
  }

  function markSeen(id) {
    if (!state.lastSeenNews) state.lastSeenNews = {};
    if (id && !state.lastSeenNews[id]) {
      state.lastSeenNews[id] = true;
      save();
      updateAutoFeedUI();
      // update NEW pill/count in place without rebuilding rip stage
      qa('[data-ticket-id="' + cssEscape(id) + '"]').forEach(function (el) { el.classList.remove('is-new'); });
      qa('.new-pill').forEach(function (pill) {
        var t = pill.closest('[data-ticket-id]');
        if (t && t.getAttribute('data-ticket-id') === id) pill.remove();
      });
    }
  }

  function startAutoFeed() {
    // seed seen on first ever visit so existing items aren't all "NEW"
    if (!state.lastSeenNews) {
      markAllSeen();
    }
    // Demo fallback queue (only used when no live feed items have been loaded yet)
    var queue = DEV_STATEMENTS.filter(function (s) { return !byId(NEWS, s.id); });
    var delays = [4500, 28000, 55000, 85000, 120000];
    function scheduleNext() {
      if (!state.liveStatements) return;
      if (feedState.loaded) { updateAutoFeedUI(); return; } // live feed takes over
      var item = queue[state.autoCursor];
      if (!item) { updateAutoFeedUI(); return; }
      var delay = delays[Math.min(state.autoCursor, delays.length - 1)];
      state.autoTimer = setTimeout(function () {
        if (!state.liveStatements) return;
        if (feedState.loaded) return;
        ingestStatement(item);
        state.autoCursor += 1;
        save();
        scheduleNext();
      }, delay);
    }
    updateAutoFeedUI();
    if (state.liveStatements) scheduleNext();
  }

  async function loadLiveFeed(opts) {
    opts = opts || {};
    try {
      var res = await fetch(FEED_URL + '?v=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) throw new Error('Feed HTTP ' + res.status);
      var data = await res.json();
      var items = Array.isArray(data) ? data : (data.items || []);
      var added = 0;
      var newestAdded = null;
      // Oldest-first merge so newest ends up on top naturally; but we upsert individually.
      var sorted = items.slice().sort(function (a,b) { return String(a.date || '').localeCompare(String(b.date || '')); });
      sorted.forEach(function (item) {
        var n = normalizeFeedItem(item);
        if (!n) return;
        var exists = byId(NEWS, n.id) || (n.sourceUrl && NEWS.some(function (x) { return x.sourceUrl === n.sourceUrl; }));
        if (exists) {
          // update metadata/link but don't mark new
          upsertNewsItem(n, { markNew: false });
          return;
        }
        var shouldMarkNew = !!state.lastSeenNews && !feedState.seenIds[n.id];
        if (upsertNewsItem(n, { markNew: shouldMarkNew })) {
          added++;
          newestAdded = n;
          feedState.seenIds[n.id] = true;
        }
      });
      feedState.loaded = true;
      feedState.lastUpdatedAt = data.updatedAt || null;
      if (added > 0) {
        state.openTicket = null;
        renderBreaking();
        renderNews();
        updateCounts();
        markWireNew();
        if (!opts.silent) toast(added + ' new official update' + (added === 1 ? '' : 's') + ' from game sources');
      } else {
        // still refresh labels/counts
        updateAutoFeedUI();
      }
      // stop demo queue once real feed is active
      if (feedState.loaded && state.autoTimer) { clearTimeout(state.autoTimer); state.autoTimer = null; }
      // update subtext with freshness
      var sub = $('autoFeedSub');
      if (sub && state.liveStatements) {
        var n = unseenStatementCount();
        var fresh = feedState.lastUpdatedAt ? ('Updated ' + fmtDate(feedState.lastUpdatedAt.slice(0,10)) + ' (auto every 5h).') : 'Auto-checking official sources every 5 hours.';
        if (n > 0) sub.textContent = n + ' new official update' + (n===1?'':'s') + ' landed. ' + fresh;
        else sub.innerHTML = 'Listening for official developer/game posts. ' + fresh + ' <span class="feed-demo-note">Links go to the official source.</span>';
      }
      return added;
    } catch (e) {
      // keep demo fallback running; no hard error for user
      console.warn('Retract feed load failed:', e);
      if (!opts.silent) {
        var sub = $('autoFeedSub');
        if (sub && state.liveStatements && !feedState.loaded) {
          sub.innerHTML = 'Listening for official developer statements. <span class="feed-demo-note">(Live feed unavailable; showing demo feed)</span>';
        }
      }
      return 0;
    }
  }

  function startLiveFeedPolling() {
    if (feedState.timer) clearInterval(feedState.timer);
    loadLiveFeed({ silent: true });
    feedState.timer = setInterval(function () {
      if (!state.liveStatements) return;
      loadLiveFeed({ silent: true });
    }, FEED_POLL_MS);
  }

  function setLiveStatements(on) {
    state.liveStatements = !!on;
    if (state.autoTimer) { clearTimeout(state.autoTimer); state.autoTimer = null; }
    save();
    updateAutoFeedUI();
    if (state.liveStatements) {
      // resume demo queue only if live feed hasn't taken over
      if (!feedState.loaded) {
        var queue = DEV_STATEMENTS.filter(function (s) { return !byId(NEWS, s.id); });
        var delays = [3000, 28000, 55000, 85000, 120000];
        (function scheduleNext() {
          if (!state.liveStatements || feedState.loaded) return;
          var item = queue[state.autoCursor];
          if (!item) { updateAutoFeedUI(); return; }
          var delay = delays[Math.min(state.autoCursor, delays.length - 1)];
          state.autoTimer = setTimeout(function () {
            if (!state.liveStatements || feedState.loaded) return;
            ingestStatement(item);
            state.autoCursor += 1;
            save();
            scheduleNext();
          }, delay);
        })();
      }
      toast('Official feed is live.');
      loadLiveFeed({ silent: true });
    } else {
      toast('Official feed paused.');
    }
  }

  /* -------------------- breaking tickets -------------------- */
  function getBreakingFiltered() {
    var list = NEWS.slice();
    if (state.breakingFilter !== 'all') list = list.filter(function (n) { return n.type === state.breakingFilter; });
    // newest first
    list.sort(function (a,b) { return (b.date || '').localeCompare(a.date || ''); });
    return list;
  }

  function ticketFacts(n) {
    var facts = n.facts || {};
    var keys = Object.keys(facts);
    if (!keys.length) return '';
    return '<div class="ticket-body-aside">' +
      '<span class="ticket-aside-label">Signal details</span>' +
      '<div class="ticket-facts">' +
        keys.map(function (k) {
          return '<div class="ticket-fact"><span>' + esc(k) + '</span><strong>' + esc(facts[k]) + '</strong></div>';
        }).join('') +
      '</div>' +
    '</div>';
  }

  function ticketMarkup(n, idx) {
    var open = state.openTicket === n.id;
    var num = (isStatement(n) ? 'S-' : 'R-') + String(100 + idx + 1);
    var bodyParas = (n.body || []).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('');
    var typeClass = n.type || 'breaking';
    var fresh = isNewItem(n);
    var sourceClass = (n.sourceKind === 'developer' || isStatement(n)) ? ' ticket-source-dev' : '';
    var newPill = fresh ? '<span class="new-pill">NEW</span>' : '';
    return '<article class="ticket' + (open ? ' is-open' : '') + (fresh ? ' is-new' : '') + '" data-ticket-id="' + esc(n.id) + '">' +
      '<span class="ticket-urgency ' + esc(typeClass) + '" aria-hidden="true"></span>' +
      '<div class="ticket-stub">' +
        '<div class="ticket-stub-top">' +
          '<span class="ticket-pass">RETRACT WIRE PASS</span>' +
          '<span class="ticket-id">' + num + '</span>' +
          '<span class="ticket-time">' + esc(shortDate(n.date)) + ' / ' + esc(n.readTime) + '</span>' +
        '</div>' +
        '<div class="ticket-stub-bottom">' +
          '<span class="ticket-type type-' + esc(typeClass) + '">' + esc(n.typeLabel || n.type) + '</span>' +
          '<span class="ticket-serial">' + (isStatement(n) ? 'DEV WIRE' : 'NEWS WIRE') + ' · ' + esc(String(1000 + idx + 1)) + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="ticket-rip" aria-hidden="true">' +
        '<span class="ticket-perf"></span>' +
        '<span class="ticket-notch top"></span>' +
        '<span class="ticket-notch bottom"></span>' +
      '</div>' +
      '<div class="ticket-main">' +
        '<div class="ticket-main-top">' +
          '<div style="min-width:0">' +
            '<div class="ticket-kicker">' +
              '<span class="ticket-kicker-source' + sourceClass + '">' + esc(n.source) + '</span>' +
              '<span class="ticket-kicker-dot" aria-hidden="true"></span>' +
              '<span>' + esc(n.categoryLabel || '') + '</span>' +
              newPill +
            '</div>' +
            '<h3 class="ticket-headline">' + esc(n.title) + '</h3>' +
          '</div>' +
        '</div>' +
        '<p class="ticket-summary">' + esc(n.deck) + '</p>' +
        '<div class="ticket-footer">' +
          '<div class="ticket-meta">' +
            '<span>' + esc(fmtDate(n.date)) + '</span>' +
            '<span class="ticket-tag">#' + esc(n.category || 'news') + '</span>' +
            (isStatement(n) ? '<span class="statement-badge">Official dev statement</span>' : '') +
            (isOfficialItem(n) ? '<span class="demo-pill live-pill">Live official feed</span>' : '<span class="demo-pill">Demo summary</span>') +
            (n.sourceUrl ? '<a class="source-link" href="' + esc(n.sourceUrl) + '" target="_blank" rel="noopener noreferrer" data-stop-rip="1">Read on official site' + (sourceDomain(n.sourceUrl) ? ' · ' + esc(sourceDomain(n.sourceUrl)) : '') + ' <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10" stroke="currentColor" stroke-width="1.7"/></svg></a>' : '') +
          '</div>' +
          '<button class="rip-btn" data-rip-id="' + esc(n.id) + '" aria-expanded="' + (open ? 'true' : 'false') + '" aria-controls="ticket-body-' + esc(n.id) + '">' +
            '<span class="rip-btn-label">' + (open ? 'Seal ticket' : 'Rip open') + '</span>' +
            '<span class="rip-btn-icon" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="m7 10 5 5 5-5" stroke="currentColor" stroke-width="1.8"/></svg></span>' +
          '</button>' +
        '</div>' +
        '<div class="ticket-body" id="ticket-body-' + esc(n.id) + '">' +
          '<div class="ticket-body-inner">' +
            '<div class="ticket-body-copy">' + bodyParas + (n.sourceUrl ? '<p class="ticket-source-cta"><a class="source-link" href="' + esc(n.sourceUrl) + '" target="_blank" rel="noopener noreferrer" data-stop-rip="1">Read full post on official site' + (sourceDomain(n.sourceUrl) ? ' · ' + esc(sourceDomain(n.sourceUrl)) : '') + ' <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10" stroke="currentColor" stroke-width="1.7"/></svg></a></p>' : '') + '</div>' +
            ticketFacts(n) +
          '</div>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function cloneMarkup(html) {
    // Make visual clones non-interactive and ID-free to avoid duplicate IDs.
    return html
      .replace(/\sdata-rip-id="[^"]*"/g, '')
      .replace(/\saria-controls="[^"]*"/g, '')
      .replace(/\sid="([^"]*)"/g, function (_, id) { return ' data-clone-id="' + id + '"'; })
      .replace(/<button /g, '<button tabindex="-1" aria-hidden="true" ');
  }

  function renderBreaking() {
    var board = $('ticketBoard');
    if (!board) return;
    var list = getBreakingFiltered();
    // Build stacked rip cards. Real ticket is interactive; left/right clones tear apart along the perforation.
    board.innerHTML = list.map(function (n, i) {
      var inner = ticketMarkup(n, i);
      var ghost = cloneMarkup(inner);
      return '' +
        '<div class="rip-card" data-rip-index="' + i + '" data-ticket-wrap="' + esc(n.id) + '">' +
          '<div class="rip-card-inner" id="ripInner-' + i + '">' +
            '<div class="rip-card-sizer">' + inner + '</div>' +
            '<div class="rip-half rip-left" aria-hidden="true"><div class="rip-half-content">' + ghost + '</div></div>' +
            '<div class="rip-half rip-right" aria-hidden="true"><div class="rip-half-content">' + ghost + '</div></div>' +
            '<div class="rip-tear-line" aria-hidden="true"></div>' +
          '</div>' +
        '</div>';
    }).join('') +
    '<div class="rip-counter" id="ripCounter"><strong>1</strong> / ' + list.length + '</div>' +
    '<div class="rip-progress" id="ripProgress">' +
      list.map(function (_, i) { return '<button class="rip-progress-dot' + (i===0?' is-active':'') + '" data-rip-dot="' + i + '" aria-label="Go to ticket ' + (i+1) + '"></button>'; }).join('') +
    '</div>';

    var count = $('statWireCount');
    if (count) count.textContent = String(list.length);
    setupRipStage();
  }

  function toggleTicket(id) {
    var opening = state.openTicket !== id;
    state.openTicket = opening ? id : null;
    if (opening) markSeen(id);
    // Update in place (no re-render) so rip stage state is preserved.
    qa('.ticket[data-ticket-id]').forEach(function (t) {
      var on = t.getAttribute('data-ticket-id') === id && state.openTicket === id;
      t.classList.toggle('is-open', on);
      var btn = t.querySelector('[data-rip-id]');
      if (btn) {
        btn.setAttribute('aria-expanded', on ? 'true' : 'false');
        var lbl = btn.querySelector('.rip-btn-label');
        if (lbl) lbl.textContent = on ? 'Seal ticket' : 'Rip open';
      }
    });
    // re-measure heights after expand/collapse
    requestAnimationFrame(syncRipCardHeights);
  }
  /* -------------------- news -------------------- */
  function getNewsFiltered() {
    var list = NEWS.slice();
    if (state.newsFilter !== 'all') {
      list = list.filter(function (n) { return n.category === state.newsFilter; });
    }
    list.sort(function (a,b) { return (b.date || '').localeCompare(a.date || ''); });
    return list;
  }

  function renderNews() {
    var list = getNewsFiltered();
    var feature = $('newsFeature');
    var feed = $('newsList');
    var most = $('mostRead');
    var wire = $('wireMini');
    if (!list.length) list = NEWS.slice();

    // Feature: prefer featured in current filter, else first
    var feat = null;
    for (var i = 0; i < list.length; i++) { if (list[i].featured) { feat = list[i]; break; } }
    if (!feat) feat = list[0];
    var rest = list.filter(function (n) { return n.id !== feat.id; });

    if (feature && feat) {
      feature.innerHTML =
        '<img class="news-feature-img" src="' + esc(feat.image) + '" alt="">' +
        '<div class="news-feature-shade"></div>' +
        '<div class="news-feature-content">' +
          '<span class="news-feature-type">' + esc(feat.categoryLabel || feat.typeLabel) + '</span>' +
          '<h3 class="news-feature-title">' + esc(feat.title) + '</h3>' +
          '<p class="news-feature-deck">' + esc(feat.deck) + '</p>' +
          '<div class="news-feature-meta">' +
            '<span>' + esc(feat.source) + '</span>' +
            '<span>' + esc(fmtDate(feat.date)) + '</span>' +
            '<span>' + esc(feat.readTime) + '</span>' +
          '</div>' +
        '</div>';
      feature.onclick = function () { openNews(feat.id); };
    }

    if (feed) {
      feed.innerHTML = rest.map(function (n) {
        return '<button class="news-row" data-news-id="' + esc(n.id) + '">' +
          '<div class="news-row-media"><img src="' + esc(n.thumb) + '" alt="" loading="lazy"></div>' +
          '<div class="news-row-content">' +
            '<p class="news-row-type' + (isStatement(n) ? ' is-statement' : '') + '">' + esc(n.categoryLabel || n.typeLabel) + (isNewItem(n) ? ' <span style="color:#d6c9a2">· NEW</span>' : '') + '</p>' +
            '<h3 class="news-row-title">' + esc(n.title) + '</h3>' +
            '<p class="news-row-deck">' + esc(n.deck) + '</p>' +
          '</div>' +
          '<div class="news-row-meta">' +
            '<span class="news-row-date">' + esc(shortDate(n.date)) + '</span>' +
            '<span class="news-row-read">Read <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-6-5 5 5-5 5" stroke="currentColor" stroke-width="1.7"/></svg></span>' +
          '</div>' +
        '</button>';
      }).join('');
    }

    if (most) {
      var popular = NEWS.slice().sort(function (a,b) { return (b.popular || 0) - (a.popular || 0); }).slice(0, 4);
      most.innerHTML = popular.map(function (n, i) {
        return '<li>' +
          '<span class="most-read-num">0' + (i + 1) + '</span>' +
          '<div>' +
            '<p class="most-read-title">' + esc(n.title) + '</p>' +
            '<span class="most-read-cat">' + esc(n.categoryLabel || '') + '</span>' +
          '</div>' +
        '</li>';
      }).join('');
    }

    if (wire) {
      var hot = NEWS.slice().sort(function (a,b) { return (b.date || '').localeCompare(a.date || ''); }).slice(0, 4);
      wire.innerHTML = hot.map(function (n) {
        var isStmt = isStatement(n);
        return '<button class="wire-mini-item" data-news-id="' + esc(n.id) + '">' +
          '<span class="wire-mini-dot' + (isStmt ? ' statement' : '') + '" aria-hidden="true"></span>' +
          '<span>' +
            '<p class="wire-mini-title">' + (isNewItem(n) ? '<span style="color:#d6c9a2;font-weight:800;font-size:10px;letter-spacing:.08em;margin-right:6px;">NEW</span>' : '') + esc(n.title) + '</p>' +
            '<span class="wire-mini-time">' + esc(isStmt ? (n.source + ' · ' + shortDate(n.date)) : shortDate(n.date)) + '</span>' +
          '</span>' +
        '</button>';
      }).join('');
    }
  }

  function openNews(id) {
    var n = byId(NEWS, id);
    if (!n) return;
    markSeen(id);
    var modal = $('newsModal');
    $('newsModalType').textContent = n.typeLabel || n.categoryLabel || 'News';
    $('newsModalType').className = 'ticket-type type-' + (n.type || 'breaking');
    $('newsModalDate').textContent = fmtDate(n.date) + ' · ' + (n.readTime || '');
    $('newsModalImage').src = n.image;
    $('newsModalImage').alt = n.title;
    $('newsModalSource').innerHTML = esc(n.source || 'Retract') + (n.sourceUrl ? ' <a class="source-link source-link-modal" href="' + esc(n.sourceUrl) + '" target="_blank" rel="noopener noreferrer">Official source <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10" stroke="currentColor" stroke-width="1.7"/></svg></a>' : '');
    $('newsModalTitle').textContent = n.title;
    $('newsModalDeck').textContent = n.deck;
    $('newsModalContent').innerHTML = (n.body || []).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + (n.sourceUrl ? '<p class="modal-source-note">Source: <a href="' + esc(n.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(n.sourceUrl) + '</a></p>' : '');
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }
  function closeNews() {
    var modal = $('newsModal');
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    if (!$('drawerOverlay').classList.contains('is-open')) document.body.classList.remove('modal-open');
  }
  /* -------------------- drawer -------------------- */
  var currentDrawerGame = null;

  function openDrawer(id) {
    var g = byId(GAMES, id);
    if (!g) return;
    currentDrawerGame = g.id;
    $('drawerImage').src = g.image;
    $('drawerImage').alt = g.title;
    $('drawerGenre').textContent = g.genreLabel;
    $('drawerTitle').textContent = g.title;
    $('drawerDev').textContent = g.developer + ' / ' + g.publisher;
    $('drawerScore').textContent = g.score ? g.score : '—';
    $('drawerDesc').textContent = g.desc;

    $('drawerBadges').innerHTML =
      '<span class="badge badge-status ' + (g.status === 'released' ? 'released' : 'upcoming') + '">' + (g.status === 'released' ? 'Out now' : 'Upcoming') + '</span>' +
      '<span class="badge badge-score' + (g.score ? '' : ' muted') + '">' + (g.score ? g.score : 'NR') + '</span>';

    var stats = [
      { label: 'Release', value: g.releaseLabel },
      { label: 'Price', value: g.price },
      { label: 'Hype', value: g.hype + ' / 100' },
      { label: 'Modes', value: g.modes }
    ];
    $('drawerStats').innerHTML = stats.map(function (s) {
      return '<div class="drawer-stat"><span class="drawer-stat-label">' + esc(s.label) + '</span><span class="drawer-stat-val">' + esc(s.value) + '</span></div>';
    }).join('');

    $('drawerPlatforms').innerHTML = (g.platforms || []).map(platformTag).join('');
    $('drawerTags').innerHTML = (g.tags || []).map(function (t) { return '<span class="drawer-tag">' + esc(t) + '</span>'; }).join('');

    var saved = isSaved(g.id);
    var saveBtn = $('drawerSaveBtn');
    saveBtn.classList.toggle('is-saved', saved);
    saveBtn.setAttribute('data-save-id', g.id);
    $('drawerSaveLabel').textContent = saved ? 'Saved to list' : 'Save to list';
    $('drawerCompareBtn').setAttribute('data-compare-id', g.id);

    var overlay = $('drawerOverlay');
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }

  function closeDrawer() {
    var overlay = $('drawerOverlay');
    if (!overlay) return;
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
    if (!$('newsModal').classList.contains('is-open')) document.body.classList.remove('modal-open');
    currentDrawerGame = null;
  }
  /* -------------------- counts -------------------- */
  function updateCounts() {
    var sc = state.saved.length;
    var cc = state.compare.length;
    var set = function (id, val) { var el = $(id); if (el) el.textContent = String(val); };
    set('savedCount', sc);
    set('compareCount', cc);
    set('savedCountMobile', sc);
    set('compareCountMobile', cc);
    set('statSavedCount', sc);
    set('statGameCount', GAMES.length);
    set('statBreakingCount', NEWS.filter(function (n) { return n.type === 'breaking' || isStatement(n); }).length);
    set('statWireCount', getBreakingFiltered().length);
    updateAutoFeedUI();

    qa('.nav-count').forEach(function (el) {
      var n = parseInt(el.textContent, 10) || 0;
      el.classList.toggle('has-items', n > 0);
    });
  }

  function cssEscape(v) {
    if (window.CSS && typeof window.CSS.escape === 'function') return window.CSS.escape(v);
    return String(v).replace(/[^a-zA-Z0-9_\-]/g, function (m) { return '\\' + m; });
  }

  /* -------------------- events -------------------- */
  function bindEvents() {
    // tabs
    document.addEventListener('click', function (e) {
      var tabBtn = e.target.closest('[data-tab]');
      if (tabBtn && !e.target.closest('[data-compare-id]') && !e.target.closest('[data-save-id]') && !e.target.closest('[data-rip-id]')) {
        // nav tab or mobile nav
        if (tabBtn.classList.contains('nav-tab') || tabBtn.classList.contains('mobile-nav-link')) {
          e.preventDefault();
          setTab(tabBtn.getAttribute('data-tab'));
          return;
        }
      }
      var tabLink = e.target.closest('[data-tab-link]');
      if (tabLink) {
        e.preventDefault();
        setTab(tabLink.getAttribute('data-tab-link'));
        return;
      }

      // save
      var saveBtn = e.target.closest('[data-save-id]');
      if (saveBtn) {
        if (saveBtn.id === 'drawerSaveBtn') return; // handled by drawer handler
        e.preventDefault();
        e.stopPropagation();
        toggleSave(saveBtn.getAttribute('data-save-id'));
        return;
      }

      // compare
      var cmpBtn = e.target.closest('[data-compare-id]');
      if (cmpBtn) {
        if (cmpBtn.id === 'drawerCompareBtn') return; // handled by drawer handler
        e.preventDefault();
        e.stopPropagation();
        var cid = cmpBtn.getAttribute('data-compare-id');
        if (isCompared(cid)) {
          setTab('compare');
        } else {
          addToCompare(cid);
        }
        return;
      }

      // source link (don't rip)
      if (e.target.closest('[data-stop-rip="1"]') || e.target.closest('.source-link')) {
        return;
      }

      // rip
      var rip = e.target.closest('[data-rip-id]');
      if (rip) {
        e.preventDefault();
        toggleTicket(rip.getAttribute('data-rip-id'));
        return;
      }

      // news row
      var newsRow = e.target.closest('[data-news-id]');
      if (newsRow) {
        e.preventDefault();
        openNews(newsRow.getAttribute('data-news-id'));
        return;
      }

      // game card open
      var card = e.target.closest('.game-card[data-game-id]');
      if (card) {
        // ignore if click was on a button inside (handled above)
        if (e.target.closest('button')) return;
        openDrawer(card.getAttribute('data-game-id'));
        return;
      }

      // clear filters
      if (e.target.closest('#clearFilters') || e.target.closest('#emptyClearFilters')) {
        e.preventDefault();
        clearFilters();
        return;
      }

      // drawer overlay close
      if (e.target === $('drawerOverlay')) closeDrawer();
      if (e.target === $('newsModal')) closeNews();
    });

    // keyboard activation for cards
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        closeNews();
        closeDrawer();
        closeMobileNav();
        return;
      }
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        var tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
        if (tag !== 'input' && tag !== 'textarea' && tag !== 'select') {
          e.preventDefault();
          var s = $('gameSearch');
          if (s) { setTab('discover', { noHash: false }); s.focus(); }
        }
      }
      if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('game-card')) {
        e.preventDefault();
        openDrawer(e.target.getAttribute('data-game-id'));
      }
    });

    // search
    var search = $('gameSearch');
    if (search) {
      search.addEventListener('input', function () {
        state.search = search.value;
        renderGames();
      });
    }

    // sort
    var sort = $('sortSelect');
    if (sort) {
      sort.addEventListener('change', function () {
        state.sort = sort.value;
        renderGames();
      });
    }

    // grid toggle
    qa('[data-grid]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.grid = btn.getAttribute('data-grid');
        qa('[data-grid]').forEach(function (b) {
          var on = b.getAttribute('data-grid') === state.grid;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        renderGames();
      });
    });

    // genre/platform/status chips
    function wireChips(containerId, attr, stateKey, renderFn) {
      var c = $(containerId);
      if (!c) return;
      c.addEventListener('click', function (e) {
        var btn = e.target.closest('.chip[' + attr + ']');
        if (!btn) return;
        state[stateKey] = btn.getAttribute(attr);
        setChipActive(containerId, attr, state[stateKey]);
        renderFn();
      });
    }
    wireChips('genreChips', 'data-genre', 'genre', renderGames);
    wireChips('platformChips', 'data-platform', 'platform', renderGames);
    wireChips('statusChips', 'data-status', 'status', renderGames);
    wireChips('breakingChips', 'data-breaking', 'breakingFilter', function () { renderBreaking(); updateCounts(); });
    wireChips('newsChips', 'data-news', 'newsFilter', renderNews);

    // compare selects
    var ca = $('compareA');
    var cb = $('compareB');
    function onCompareChange() {
      var va = ca ? ca.value : '';
      var vb = cb ? cb.value : '';
      // allow same? prevent
      if (va && vb && va === vb) {
        // if changed A to equal B, clear B
        if (document.activeElement === ca) { vb = ''; if (cb) cb.value = ''; }
        else { va = ''; if (ca) ca.value = ''; }
        toast('Pick two different games to compare.');
      }
      state.compare = [va, vb].filter(Boolean);
      save();
      syncCompareUI();
      renderCompare();
    }
    if (ca) ca.addEventListener('change', onCompareChange);
    if (cb) cb.addEventListener('change', onCompareChange);

    // drawer buttons
    $('drawerClose').addEventListener('click', closeDrawer);
    $('drawerSaveBtn').addEventListener('click', function () {
      if (currentDrawerGame) toggleSave(currentDrawerGame);
    });
    $('drawerCompareBtn').addEventListener('click', function () {
      var id = currentDrawerGame;
      if (!id) return;
      addToCompare(id);
      closeDrawer();
      setTab('compare');
    });

    // news modal
    $('newsModalClose').addEventListener('click', closeNews);

    // live statement feed toggle
    var feedToggle = $('autoFeedToggle');
    if (feedToggle) feedToggle.addEventListener('click', function () { setLiveStatements(!state.liveStatements); });

    var enterMenu = $('enterMainMenuBtn');
    if (enterMenu) enterMenu.addEventListener('click', function () { setTab('discover'); });

    // mobile nav
    var mobileToggle = $('mobileNavToggle');
    if (mobileToggle) mobileToggle.addEventListener('click', toggleMobileNav);

    // hash
    window.addEventListener('hashchange', function () {
      var t = readHash();
      if (t !== state.tab) setTab(t, { noHash: true });
    });
  }

  function init() {
    updateClock();
    setInterval(updateClock, 15000);
    NEWS.forEach(normalizeNewsItem);
    renderCompareSelects();
    renderGames();
    renderBreaking();
    renderNews();
    renderSaved();
    renderCompare();
    updateCounts();
    bindEvents();
    setTab(readHash(), { noHash: true });
    startAutoFeed();        // demo fallback (auto-pauses once live feed loads)
    startLiveFeedPolling(); // real official feed (every 5h via feed.json; polled while open)
    setupRipStage();
  }


/* -------------------- scroll-rip stage -------------------- */
  var ripState = { index: 0, total: 0, onScroll: null, raf: 0, currentP: 0, targetP: 0, anim: 0 };

  function syncRipCardHeights() {
    var board = $('ticketBoard');
    if (!board) return;
    qa('.rip-card', board).forEach(function (card) {
      var sizer = card.querySelector('.rip-card-sizer .ticket');
      var inner = card.querySelector('.rip-card-inner');
      var leftC = card.querySelector('.rip-left .rip-half-content');
      var rightC = card.querySelector('.rip-right .rip-half-content');
      if (!sizer || !inner) return;
      var h = sizer.offsetHeight;
      var w = inner.offsetWidth || sizer.offsetWidth;
      if (h < 180) h = 220;
      inner.style.height = h + 'px';
      if (leftC) { leftC.style.height = h + 'px'; leftC.style.width = w + 'px'; }
      if (rightC) { rightC.style.height = h + 'px'; rightC.style.width = w + 'px'; }
      // compute split point (end of stub + half perforation) = dotted line
      var stub = sizer.querySelector('.ticket-stub');
      var perf = sizer.querySelector('.ticket-rip');
      var split = Math.round(w * 0.28);
      if (stub && stub.offsetWidth > 0 && perf && perf.offsetWidth > 0) {
        split = stub.offsetWidth + (perf.offsetWidth / 2);
      } else if (stub && stub.offsetWidth > 0 && w > 700) {
        split = stub.offsetWidth + 17;
      } else {
        // stacked/mobile: split proportionally so the tear still feels like a ticket rip
        split = Math.round(w * 0.32);
      }
      card._ripH = h;
      card._ripW = w;
      card._ripSplit = split;
      // position tear line
      var tear = card.querySelector('.rip-tear-line');
      if (tear) { tear.style.left = split + 'px'; }
      // set clip paths dynamically
      var leftHalf = card.querySelector('.rip-left');
      var rightHalf = card.querySelector('.rip-right');
      if (leftHalf) { leftHalf.style.clipPath = 'inset(0 calc(100% - ' + split + 'px) 0 0)'; leftHalf.style.webkitClipPath = 'inset(0 calc(100% - ' + split + 'px) 0 0)'; }
      if (rightHalf) { rightHalf.style.clipPath = 'inset(0 0 0 ' + split + 'px)'; rightHalf.style.webkitClipPath = 'inset(0 0 0 ' + split + 'px)'; }
    });
    // keep stage height in sync
    var stage = $('ripStage');
    var sticky = $('ripStageSticky');
    if (stage && sticky) {
      var total = qa('.rip-card', board).length;
      ripState.total = total;
      var per = Math.max(window.innerHeight * 0.75, 520);
      stage.style.height = (Math.max(1, total) * per + window.innerHeight * 0.5) + 'px';
      sticky.style.minHeight = Math.min(window.innerHeight * 0.72, 760) + 'px';
    }
    applyRipProgress();
  }

  function applyRipProgress(immediate) {
    var board = $('ticketBoard');
    var stage = $('ripStage');
    if (!board || !stage) return;
    var cards = qa('.rip-card', board);
    var total = cards.length;
    ripState.total = total;
    if (!total) return;

    var rect = stage.getBoundingClientRect();
    var vh = window.innerHeight || 800;
    var scrollable = Math.max(stage.offsetHeight - vh, 1);
    var scrolled = Math.min(Math.max(-rect.top, 0), scrollable);
    var target = scrolled / scrollable; // 0..1
    ripState.targetP = target;
    if (immediate || ripState.currentP == null) {
      ripState.currentP = target;
    } else {
      // smooth interpolation for a softer feel
      ripState.currentP += (target - ripState.currentP) * 0.16;
      if (Math.abs(target - ripState.currentP) < 0.0004) ripState.currentP = target;
    }
    var p = ripState.currentP;
    var seg = 1 / total;
    var active = Math.min(total - 1, Math.floor(p / seg + 0.0001));
    ripState.index = active;

    cards.forEach(function (card, i) {
      var local = (p - i * seg) / seg; // 0..1 within this card's segment
      if (local < 0) local = 0;
      if (local > 1) local = 1;
      // hold the card visible, then rip smoothly near end of its segment
      var ripStart = 0.56;
      var t = 0;
      if (local > ripStart) t = (local - ripStart) / (1 - ripStart);
      if (t < 0) t = 0; if (t > 1) t = 1;
      // smoother ease in-out
      var te = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      var left = card.querySelector('.rip-left');
      var right = card.querySelector('.rip-right');
      var tear = card.querySelector('.rip-tear-line');
      var inner = card.querySelector('.rip-card-inner');

      var isActive = (i === active);
      var isPast = i < active;
      var isFuture = i > active + 1;

      var finished = isPast || (isActive && t >= 1);
      card.classList.toggle('is-active', isActive || (i === active + 1 && t > 0.7));
      card.style.zIndex = String(total - i + (isActive ? 10 : 0));
      card.style.opacity = (isFuture || finished) ? '0' : '1';
      card.style.pointerEvents = (isActive && !finished) ? 'auto' : 'none';

      var w = card._ripW || 900;
      var split = card._ripSplit || Math.round(w * 0.28);
      // Move both halves completely off-screen by the end of the rip (no vanish/pop).
      // Use viewport-based travel so both halves fully clear the screen before hiding.
      var vw = window.innerWidth || w || 1200;
      var outL = split + vw * 0.6;
      var outR = (w - split) + vw * 0.6;
      var travel = isPast ? 1 : (isActive ? te : 0);
      var offsetL = outL * travel;
      var offsetR = outR * travel;
      var drop = 10 * travel;
      var rotL = 1.1 * travel;
      var rotR = 1.1 * travel;
      // Keep fully visible during the whole exit.
      var fade = 1;

      // Sideways tear along the perforation: both halves leave the screen fully and in sync.
      if (left) {
        left.style.transform = 'translate3d(' + (-offsetL).toFixed(2) + 'px,' + (-drop).toFixed(2) + 'px,0) rotate(' + (-rotL).toFixed(3) + 'deg)';
        left.style.opacity = String(fade);
        left.style.visibility = (isPast || (isActive && t >= 1)) ? 'hidden' : 'visible';
      }
      if (right) {
        right.style.transform = 'translate3d(' + (offsetR).toFixed(2) + 'px,' + (drop).toFixed(2) + 'px,0) rotate(' + (rotR).toFixed(3) + 'deg)';
        right.style.opacity = String(fade);
        right.style.visibility = (isPast || (isActive && t >= 1)) ? 'hidden' : 'visible';
      }
      if (tear) {
        tear.style.left = split + 'px';
        tear.style.opacity = (isActive && t > 0.01 && t < 0.98) ? String(Math.min(1, t * 2.2) * (1 - Math.max(0, t - 0.82) / 0.18)) : '0';
        tear.style.transform = 'scaleY(' + (0.15 + te * 0.85) + ')';
      }
      if (inner) {
        inner.style.transform = (isActive && t < 1) ? 'scale(1)' : 'scale(0.997)';
      }
      // mark as past only after the rip completed (t>=1) so the exit animation is never skipped
      card.classList.toggle('is-ripping', isActive && t > 0.01 && t < 1);
      card.classList.toggle('is-past', finished);
    });

    // counter / dots
    var counter = $('ripCounter');
    if (counter) counter.innerHTML = '<strong>' + (active + 1) + '</strong> / ' + total;
    qa('.rip-progress-dot', board).forEach(function (d, i) {
      d.classList.toggle('is-active', i === active);
      d.classList.toggle('is-done', i < active);
    });

    // hint / finish
    var hint = $('ripScrollHint');
    if (hint) hint.classList.toggle('is-hidden', p > 0.08);
    var finish = $('breakingFinish');
    var done = active >= total - 1 && p > (1 - (0.35 / Math.max(total,1)));
    if (finish) finish.classList.toggle('is-visible', done);

    // Auto-enter main menu once the last ticket has been ripped away
    if (done && !state._autoMenuDone) {
      state._autoMenuDone = true;
      clearTimeout(state._autoMenuTimer);
      state._autoMenuTimer = setTimeout(function () {
        if (state.tab === 'breaking') setTab('discover');
      }, 900);
    }
    if (!done) {
      state._autoMenuDone = false;
      clearTimeout(state._autoMenuTimer);
    }

    // keep animating while smoothing catches up
    if (Math.abs(ripState.targetP - ripState.currentP) > 0.0004) {
      ripState.anim = requestAnimationFrame(function () { ripState.anim = 0; applyRipProgress(false); });
    } else {
      ripState.anim = 0;
    }
  }

  function setupRipStage() {
    var board = $('ticketBoard');
    var stage = $('ripStage');
    if (!board || !stage) return;
    // If filter changed, reset scroll offset a bit only when out of range
    syncRipCardHeights();
    if (ripState.onScroll) window.removeEventListener('scroll', ripState.onScroll, { passive: true });
    ripState.onScroll = function () {
      if (state.tab !== 'breaking') return;
      if (!ripState.anim) ripState.anim = requestAnimationFrame(function () { ripState.anim = 0; applyRipProgress(false); });
    };
    window.addEventListener('scroll', ripState.onScroll, { passive: true });
    window.addEventListener('resize', function () { syncRipCardHeights(); applyRipProgress(true); }, { passive: true });
    // dot clicks
    qa('[data-rip-dot]').forEach(function (dot) {
      dot.addEventListener('click', function (e) {
        e.preventDefault();
        var i = parseInt(dot.getAttribute('data-rip-dot'), 10) || 0;
        scrollToRipIndex(i);
      });
    });
    // initial
    requestAnimationFrame(function () { syncRipCardHeights(); applyRipProgress(true); });
  }

  function scrollToRipIndex(i) {
    var stage = $('ripStage');
    if (!stage) return;
    var total = ripState.total || 1;
    var vh = window.innerHeight || 800;
    var scrollable = Math.max(stage.offsetHeight - vh, 1);
    var seg = 1 / total;
    var targetP = i * seg + 0.02;
    var top = window.scrollY + stage.getBoundingClientRect().top + (scrollable * targetP);
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

})();
