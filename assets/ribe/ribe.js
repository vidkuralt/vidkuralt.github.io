/* Ribe: helper for playing the board game over a call.
   One person is the game master ("setter" in the code) and sets the evil fish, the other is the player and
   picks. After a round they swap roles; "match" keeps the totals of both. Each uses this page on their own
   device; nothing is sent anywhere. The setter's page knows the secrets and applies the rules by itself.
   The player's page does not know them, so it asks what the setter said and then applies the same rules. */
(function (root) {
  'use strict';

  /* ---------- Rules (no DOM, so they can be tested on their own) ---------- */

  var COLORS = {};
  function fill(from, to, color) { for (var i = from; i <= to; i++) COLORS[i] = color; }
  fill(1, 12, 'white'); fill(13, 15, 'gray'); fill(16, 18, 'red'); fill(19, 20, 'blue');
  fill(21, 23, 'green'); fill(24, 24, 'yellow'); fill(25, 25, 'orange'); fill(26, 26, 'black');

  var COUNT = 26;
  var POINTS = { white: 1, gray: 1, blue: 3, green: -2, red: 5, yellow: 0, orange: 0 };
  var TRAITS = ['X', 'Y', 'K', 'Z'];

  function isMixed(id) { return ['red', 'blue', 'green'].indexOf(COLORS[id]) >= 0; }
  function canBeEvil(id) { return COLORS[id] === 'white' || isMixed(id); }

  function newGame(mode, match) {
    return {
      mode: mode, match: match || { round: 1, me: 0, them: 0 }, phase: mode === 'setter' ? 'setup' : 'play',
      evil: {}, traits: {}, usedTraits: {}, black: { text: '', points: 0 },
      gone: {}, suspects: {}, score: 0, lives: 0, shield: false, pending: null,
      prompt: null, result: '', saved: false, last: [], log: []
    };
  }

  function alive(s) {
    var ids = [];
    for (var i = 1; i <= COUNT; i++) if (!s.gone[i]) ids.push(i);
    return ids;
  }

  function evilCandidates(s) {
    return alive(s).filter(function (id) { return canBeEvil(id) && !s.evil[id]; });
  }

  function traitOf(s, id) {
    return TRAITS.filter(function (t) { return s.traits[t] === id; })[0] || '';
  }

  function finishIfEmpty(s) {
    if (s.phase === 'play' && !s.prompt && !alive(s).length) { s.phase = 'over'; s.result = 'empty'; }
  }

  /* Applies one pick. facts: { evil, trait, points } where points is only for the black fish. */
  function pick(s, id, facts) {
    var color = COLORS[id];
    var before = s.score;
    var notes = [];
    var evil = !!facts.evil && canBeEvil(id) && !s.shield;
    if (s.shield) notes.push('zaščita zelene je porabljena');
    s.shield = false;
    s.gone[id] = 'picked';
    delete s.suspects[id];

    if (facts.trait) s.usedTraits[facts.trait] = id;
    if (facts.trait === 'X') { s.lives++; notes.push('X: dodatno življenje'); }

    var loses = color === 'red' ? !evil : evil;
    var saved = loses && s.lives > 0;
    if (saved) { s.lives--; loses = false; notes.push('rešilo te je dodatno življenje'); }

    /* 1. The yellow or orange fish picked just before */
    if (s.pending === 'yellow') {
      if (!evil) { s.score -= 25; notes.push('rumena od prej: −25 T'); }
      else if (!loses) { s.score += 25; notes.push('rumena od prej: +25 T'); }
    } else if (s.pending === 'orange') {
      if (!evil) { s.score -= 10; notes.push('oranžna od prej: −10 T'); }
      else if (loses) { s.score += 10; notes.push('oranžna od prej: +10 T'); }
    }
    s.pending = null;

    /* 2. The trait works on the points collected so far */
    if (facts.trait === 'K') { s.score *= 2; notes.push('K: točke so podvojene'); }
    if (facts.trait === 'Z') { s.score = s.score ? -s.score : 0; notes.push('Z: predznak točk je zamenjan'); }
    if (facts.trait === 'Y') notes.push(s.mode === 'setter' ? 'Y: daj namig' : 'Y: dobiš namig');

    /* 3. The fish itself */
    if (!loses && !saved) {
      var points = color === 'black' ? (Number(facts.points) || 0) : POINTS[color];
      s.score += points;
      if (points) notes.push(signed(points) + ' T');
      if (color === 'green') { s.shield = true; notes.push('naslednja riba je prijazna'); }
      if (color === 'yellow' || color === 'orange') { s.pending = color; notes.push('o točkah odloči naslednja riba'); }
      if (color === 'black' && s.black.text) notes.push('pravilo: ' + s.black.text);
      if (color === 'gray' && alive(s).length) s.prompt = { type: 'kill', need: Math.min(3, alive(s).length), chosen: [] };
      if (color === 'blue') {
        notes.push('zlobna postane še ena riba');
        if (s.mode === 'setter' && evilCandidates(s).length) s.prompt = { type: 'evil' };
      }
    }
    if (loses) { s.phase = 'over'; s.result = 'lost'; notes.push('konec igre'); }

    var kind = canBeEvil(id) ? (evil ? 'zlobna' : 'prijazna') : '';
    s.last = ['Riba ' + id + (kind ? ' je ' + kind : '')].concat(notes);
    s.log.unshift({ id: id, text: s.last.join(' · '), change: s.score - before, score: s.score });
    finishIfEmpty(s);
    return s;
  }

  function kill(s, ids) {
    ids.forEach(function (id) { s.gone[id] = 'killed'; delete s.suspects[id]; });
    s.prompt = null;
    s.last = ['Ubite ribe: ' + ids.join(', ')];
    s.log.unshift({ id: null, text: s.last[0], change: 0, score: s.score });
    finishIfEmpty(s);
    return s;
  }

  function addEvil(s, id) {
    s.evil[id] = true;
    s.prompt = null;
    /* The setter must announce a new evil fish only if it is red, blue or green */
    s.last = [isMixed(id) ? 'Povej: nova zlobna riba je med rdečimi, modrimi in zelenimi' : 'Nova zlobna riba je bela. Tega ti ni treba povedati.'];
    s.log.unshift({ id: null, text: 'Nova zlobna: ' + id, change: 0, score: s.score });
    return s;
  }

  /* Totals of the match including the current round; the points always belong to the one who picks */
  function totals(s) {
    var mine = s.mode === 'player';
    return { me: s.match.me + (mine ? s.score : 0), them: s.match.them + (mine ? 0 : s.score) };
  }

  function nextRound(s) {
    var t = totals(s);
    return newGame(s.mode === 'player' ? 'setter' : 'player', { round: s.match.round + 1, me: t.me, them: t.them });
  }

  function sample(list, n) {
    var a = list.slice(), out = [];
    while (out.length < n && a.length) out.push(a.splice(Math.floor(Math.random() * a.length), 1)[0]);
    return out;
  }

  function counts(s) {
    var c = { white: 0, mixed: 0 };
    Object.keys(s.evil).forEach(function (id) { if (isMixed(id)) c.mixed++; else c.white++; });
    return c;
  }

  function signed(n) { return n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0'; }
  function plain(n) { return n < 0 ? '−' + Math.abs(n) : String(n); }

  var rules = { newGame: newGame, pick: pick, kill: kill, addEvil: addEvil, alive: alive, counts: counts,
    nextRound: nextRound, totals: totals, evilCandidates: evilCandidates, traitOf: traitOf, sample: sample, COLORS: COLORS };
  if (typeof module !== 'undefined' && module.exports) { module.exports = rules; return; }

  /* ---------- Page ---------- */

  var app = document.getElementById('ribe-app');
  if (!app) return;

  var NAMES = { white: 'bela', gray: 'siva', red: 'rdeča', blue: 'modra', green: 'zelena', yellow: 'rumena', orange: 'oranžna', black: 'črna' };
  var TRAIT_NAMES = { X: 'dodatno življenje', Y: 'namig', K: 'krompir riba', Z: 'riba zmešnjav' };

  /* Position (per cent of the board) and tilt of each fish, as on the printed sheet */
  var PLACES = [[4.5,4,28],[20.2,4.7,12],[39.6,11.3,-7],[60.2,1.3,12],[79.7,.3,12],[4.6,25,-17],[25.5,22.5,-16],[47.7,24.8,-14],
    [65.1,20.3,-17],[81.6,18.5,40],[57.7,39.2,12],[78.1,38.2,38],[3.9,47.7,12],[16.3,35.3,28],[33.1,42,-12],[.6,74.5,12],[12.9,61.3,12],
    [20.9,77.8,12],[37.8,82.7,12],[50.1,70.3,12],[67.6,73.7,12],[66.5,52.2,-14],[86.5,66.2,12],[46.1,53.3,12],[32.9,63.7,35],[82.7,81.8,33]];

  var KEY = 'ribe-game', RECORDS = 'ribe-records';
  var state = load(KEY, null), history = [], hidden = false, marking = false, confirmNew = false, ask = null;
  if (!state || !state.mode || !state.gone || !state.match) state = null;

  function load(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
  }
  function store(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private window: play without saving */ }
  }
  function esc(text) {
    return String(text).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; });
  }

  function change(fn) {
    history.push(JSON.stringify(state));
    if (history.length > 80) history.shift();
    fn(state);
    confirmNew = false;
    store(KEY, state);
    render();
  }

  function fish(id) {
    var s = state, color = COLORS[id], place = PLACES[id - 1];
    var knows = s.mode === 'setter' && (!hidden || s.phase === 'over');
    var evil = knows && s.evil[id];
    var trait = knows ? traitOf(s, id) : '';
    var chosen = s.prompt && s.prompt.type === 'kill' && s.prompt.chosen.indexOf(id) >= 0;
    var asked = ask && ask.id === id;
    var gone = s.gone[id];
    var blocked = !!gone || s.phase === 'over' || (s.prompt && s.prompt.type === 'evil' && evilCandidates(s).indexOf(id) < 0) ||
      (s.phase === 'setup' && !canBeEvil(id));
    var label = 'Riba ' + id + ', ' + NAMES[color] + (gone === 'picked' ? ', že izbrana' : gone ? ', ubita' : '') +
      (evil ? ', zlobna' : '') + (trait ? ', lastnost ' + trait : '') + (s.suspects[id] ? ', sumljiva' : '');
    return '<button type="button" class="ribe-fish ribe-fish--' + color + (gone ? ' is-gone' : '') + (evil ? ' is-evil' : '') +
      (chosen || asked ? ' is-chosen' : '') + (blocked && !gone ? ' is-blocked' : '') + '" data-fish="' + id + '" style="--x:' + place[0] + '%;--y:' + place[1] +
      '%;--tilt:' + place[2] + 'deg" aria-label="' + label + '"' + (blocked ? ' disabled' : '') + '>' +
      '<svg viewBox="-3 -3 130 90" aria-hidden="true"><g class="ribe-fish__shape"><polygon points="70,42 116,4 112,80"/>' +
      (evil ? '<path class="ribe-fish__horns" d="M24 22 L18 0 L38 16 Z M54 16 L74 0 L68 22 Z"/>' : '') +
      '<ellipse cx="46" cy="42" rx="44" ry="26"/><text x="46" y="49">' + id + '</text></g>' +
      (gone === 'killed' ? '<path class="ribe-fish__cross" d="M20 14 L92 70 M92 14 L20 70"/>' : '') + '</svg>' +
      (trait ? '<span class="ribe-badge">' + trait + '</span>' : s.suspects[id] ? '<span class="ribe-badge">?</span>' : '') + '</button>';
  }

  function button(action, text, options) {
    options = options || {};
    return '<button type="button" class="ribe-btn' + (options.main ? ' ribe-btn--main' : '') + '" data-do="' + action + '"' +
      (options.off ? ' disabled' : '') + (options.pressed !== undefined ? ' aria-pressed="' + options.pressed + '"' : '') + '>' + text + '</button>';
  }

  function roleView() {
    return '<p><b>Kdo si v prvi rundi?</b> Drugi naj izbere drugo vlogo. Po vsaki rundi vlogi zamenjata.</p><div class="ribe-roles">' +
      '<button type="button" class="ribe-role" data-do="role-player"><b>Igralec</b><span>Izbiraš ribe. Po vsaki izbiri vneseš, kaj je povedal game master, stran pa šteje točke.</span></button>' +
      '<button type="button" class="ribe-role" data-do="role-setter"><b>Game master</b><span>Določiš zlobne ribe in vodiš igro. Stran sama uporabi pravila in ti pove, kaj sporočiti igralcu.</span></button></div>' + recordsView();
  }

  function setupView() {
    var c = counts(state);
    var options = function (t) {
      var out = '<option value="">brez</option>';
      for (var i = 1; i <= COUNT; i++) {
        var other = traitOf(state, i);
        if (!other || other === t) out += '<option' + (state.traits[t] === i ? ' selected' : '') + '>' + i + '</option>';
      }
      return out;
    };
    return matchView() + '<p class="ribe-say"><b>Klikni ribe, ki naj bodo zlobne.</b> Bele: ' + c.white + ' od 3. Rdeče, modre in zelene: ' + c.mixed + ' od 2.</p>' + board() +
      '<div class="ribe-fields">' + TRAITS.map(function (t) {
        return '<label>' + t + ', ' + TRAIT_NAMES[t] + '<select data-trait="' + t + '">' + options(t) + '</select></label>';
      }).join('') +
      '<label class="ribe-wide">Pravilo za črno ribo (neobvezno)<input data-black="text" maxlength="120" value="' + esc(state.black.text) + '"></label>' +
      '<label>Točke za črno ribo<input data-black="points" type="number" step="1" value="' + esc(state.black.points) + '"></label></div>' +
      '<div class="ribe-row">' + button('start', 'Začni igro', { main: true, off: c.white !== 3 || c.mixed !== 2 }) + button('draw-setup', 'Izžrebaj vse') + button('leave', 'Nazaj') + '</div>';
  }

  function matchView() {
    var t = totals(state);
    return '<div class="ribe-match"><span><b>Runda ' + state.match.round + '</b>: si ' + (state.mode === 'setter' ? 'game master' : 'igralec') + '</span>' +
      '<span>Skupaj: ti <b>' + plain(t.me) + ' T</b>, soigralec <b>' + plain(t.them) + ' T</b></span></div>';
  }

  function board() {
    var out = '';
    for (var i = 1; i <= COUNT; i++) out += fish(i);
    return '<div class="ribe-board">' + out + '</div>';
  }

  function sayView() {
    var s = state;
    if (ask) return askView();
    if (s.prompt && s.prompt.type === 'kill') {
      return '<div class="ribe-say"><b>Siva ubije ' + s.prompt.need + (s.prompt.need === 1 ? ' ribo' : s.prompt.need === 2 ? ' ribi' : ' ribe') + '.</b> ' +
        (s.mode === 'setter' ? 'Izžrebaj jih in jih povej igralcu.' : 'Klikni tiste, ki jih pove game master.') +
        ' Izbrano: ' + (s.prompt.chosen.join(', ') || 'nič') + '.<div class="ribe-row">' + button('draw-kill', 'Izžrebaj', { main: s.mode === 'setter' }) +
        button('kill', 'Potrdi izbrane', { off: s.prompt.chosen.length !== s.prompt.need, main: s.mode === 'player' }) + '</div></div>';
    }
    if (s.prompt && s.prompt.type === 'evil') {
      return '<div class="ribe-say"><b>' + esc(s.last.join(' · ')) + '.</b> Klikni ribo, ki naj postane zlobna.<div class="ribe-row">' + button('draw-evil', 'Izžrebaj', { main: true }) + '</div></div>';
    }
    if (s.phase === 'over') {
      return '<div class="ribe-say"><b>' + (s.result === 'lost' ? (s.mode === 'setter' ? 'Igralec je izgubil.' : 'Izgubil si.') : 'Konec igre.') + ' Rezultat: ' + plain(s.score) + ' T.</b> ' + esc(s.last.join(' · ')) +
        '<div class="ribe-row">' + button('next', 'Naslednja runda: zamenjajta vlogi', { main: true }) + '</div>' + (s.saved ? '' : '<form class="ribe-row" data-form="record"><label class="ribe-inline">Ime <input name="player" maxlength="30" required></label><button class="ribe-btn">Vpiši med rekorde</button></form>') + '</div>';
    }
    if (s.last.length) return '<div class="ribe-say"><b>' + esc(s.last.join(' · ')) + '.</b></div>';
    return '<div class="ribe-say">' + (s.mode === 'setter' ? 'Ko igralec pove številko ribe, jo klikni.' : 'Povej številko ribe in jo klikni.') + '</div>';
  }

  function askView() {
    var id = ask.id, color = COLORS[id];
    var radio = function (name, value, text, checked) {
      return '<label class="ribe-choice"><input type="radio" name="' + name + '" value="' + value + '"' + (checked ? ' checked' : '') + ' required>' + text + '</label>';
    };
    var out = '<form class="ribe-say" data-form="ask"><b>Riba ' + id + ' (' + NAMES[color] + '): kaj je povedal game master?</b>';
    if (canBeEvil(id) && !state.shield) out += '<div class="ribe-row">' + radio('evil', '0', color === 'red' ? 'Prijazna (izgubiš)' : 'Prijazna') +
      radio('evil', '1', color === 'red' ? 'Zlobna (5 T)' : 'Zlobna (izgubiš)') + '</div>';
    if (canBeEvil(id) && state.shield) out += '<div>Zaradi zelene velja za prijazno' + (color === 'red' ? ', zato z rdečo izgubiš' : '') + '.</div>';
    out += '<div class="ribe-row">' + radio('trait', '', 'Brez lastnosti', true) + TRAITS.filter(function (t) { return !state.usedTraits[t]; }).map(function (t) {
      return radio('trait', t, t + ', ' + TRAIT_NAMES[t]);
    }).join('') + '</div>';
    if (color === 'black') out += '<label class="ribe-inline">Točke črne ribe <input name="points" type="number" step="1" value="0" required></label>';
    return out + '<div class="ribe-row"><button class="ribe-btn ribe-btn--main">Potrdi</button>' + button('cancel-ask', 'Prekliči') + '</div></form>';
  }

  function statusView() {
    var s = state, tags = [];
    if (s.lives) tags.push('Dodatno življenje: ' + s.lives);
    if (s.shield) tags.push('Naslednja je prijazna');
    if (s.pending) tags.push(s.pending === 'yellow' ? 'Rumena čaka' : 'Oranžna čaka');
    var left = alive(s).length;
    return '<div class="ribe-status"><div class="ribe-score">' + button('minus', '−') + '<span><b>' + plain(s.score) + '</b> T</span>' + button('plus', '+') + '</div>' +
      '<div>Rib v igri: <b>' + left + '</b>' + (s.mode === 'setter' && !hidden ? ', zlobnih: <b>' + alive(s).filter(function (id) { return s.evil[id]; }).length + '</b>' : '') + '</div>' +
      tags.map(function (t) { return '<span class="ribe-tag">' + t + '</span>'; }).join('') + '</div>';
  }

  function playView() {
    var s = state;
    return matchView() + statusView() + '<div aria-live="polite">' + sayView() + '</div>' + board() +
      '<div class="ribe-row">' + button('undo', 'Razveljavi', { off: !history.length }) +
      (s.mode === 'setter' ? button('hide', 'Skrij zlobne', { pressed: hidden }) : s.phase === 'play' ? button('mark', 'Označi sumljive', { pressed: marking }) : '') +
      (s.phase === 'play' ? button('stop', 'Končaj igro', { off: !!s.prompt || !!ask }) : '') +
      button('new', confirmNew ? 'Klikni še enkrat za novo igro' : 'Nova igra') + '</div>' +
      (s.log.length ? '<details class="ribe-details" open><summary>Potek igre</summary><ol class="ribe-log">' + s.log.map(function (l) {
        return '<li><span>' + esc(l.text) + '</span><b>' + plain(l.score) + ' T</b></li>';
      }).join('') + '</ol></details>' : '') + recordsView();
  }

  function recordsView() {
    var list = load(RECORDS, []);
    if (!Array.isArray(list) || !list.length) return '';
    return '<div class="ribe-records"><b>Rekordi</b> (na tej napravi)<ol>' + list.map(function (r) {
      return '<li>' + esc(r.name) + ': <b>' + plain(Number(r.score) || 0) + ' T</b></li>';
    }).join('') + '</ol></div>';
  }

  function render() {
    var active = document.activeElement, focus = '';
    if (active && app.contains(active)) {
      if (active.dataset.fish) focus = '[data-fish="' + active.dataset.fish + '"]';
      else if (active.dataset.do) focus = '[data-do="' + active.dataset.do + '"]';
      else if (active.dataset.trait) focus = '[data-trait="' + active.dataset.trait + '"]';
    }
    app.innerHTML = !state ? roleView() : state.phase === 'setup' ? setupView() : playView();
    var next = focus && app.querySelector(focus);
    if (next && !next.disabled) next.focus({ preventScroll: true });
  }

  function clickFish(id) {
    var s = state;
    if (s.phase === 'setup') {
      var c = counts(s);
      if (!s.evil[id] && (isMixed(id) ? c.mixed >= 2 : c.white >= 3)) return;
      if (s.evil[id]) delete s.evil[id]; else s.evil[id] = true;
      store(KEY, s); render();
    } else if (s.prompt && s.prompt.type === 'kill') {
      var at = s.prompt.chosen.indexOf(id);
      if (at >= 0) s.prompt.chosen.splice(at, 1);
      else if (s.prompt.chosen.length < s.prompt.need) s.prompt.chosen.push(id);
      store(KEY, s); render();
    } else if (s.prompt && s.prompt.type === 'evil') {
      change(function (g) { addEvil(g, id); });
    } else if (marking) {
      if (s.suspects[id]) delete s.suspects[id]; else s.suspects[id] = true;
      store(KEY, s); render();
    } else if (s.mode === 'player') {
      ask = { id: id }; render();
      var first = app.querySelector('[data-form="ask"] input');
      if (first) first.focus({ preventScroll: true });
      app.querySelector('[data-form="ask"]').scrollIntoView({ block: 'nearest' });
    } else {
      change(function (g) { pick(g, id, { evil: !!g.evil[id], trait: traitOf(g, id), points: g.black.points }); });
    }
  }

  var actions = {
    'role-setter': function () { start('setter'); },
    'role-player': function () { start('player'); },
    leave: function () { state = null; store(KEY, null); render(); },
    start: function () { state.phase = 'play'; history = []; store(KEY, state); render(); },
    'draw-setup': function () {
      var whites = [], mixed = [], all = [];
      for (var i = 1; i <= COUNT; i++) { all.push(i); if (COLORS[i] === 'white') whites.push(i); if (isMixed(i)) mixed.push(i); }
      state.evil = {}; state.traits = {};
      sample(whites, 3).concat(sample(mixed, 2)).forEach(function (id) { state.evil[id] = true; });
      sample(all, 4).forEach(function (id, n) { state.traits[TRAITS[n]] = id; });
      store(KEY, state); render();
    },
    'draw-kill': function () { state.prompt.chosen = sample(alive(state), state.prompt.need); store(KEY, state); render(); },
    kill: function () { change(function (g) { kill(g, g.prompt.chosen.slice()); }); },
    'draw-evil': function () { change(function (g) { addEvil(g, sample(evilCandidates(g), 1)[0]); }); },
    'cancel-ask': function () { ask = null; render(); },
    next: function () {
      state = nextRound(state); history = []; ask = null; hidden = false; marking = false; confirmNew = false;
      store(KEY, state); render(); app.scrollIntoView({ block: 'start' });
    },
    undo: function () { ask = null; state = JSON.parse(history.pop()); store(KEY, state); render(); },
    hide: function () { hidden = !hidden; render(); },
    mark: function () { marking = !marking; ask = null; render(); },
    minus: function () { change(function (g) { g.score--; }); },
    plus: function () { change(function (g) { g.score++; }); },
    stop: function () { change(function (g) { g.phase = 'over'; g.result = 'stopped'; }); },
    'new': function () {
      if (!confirmNew) { confirmNew = true; render(); return; }
      state = null; history = []; ask = null; hidden = false; marking = false; confirmNew = false;
      store(KEY, null); render();
    }
  };

  function start(mode) { state = newGame(mode); history = []; ask = null; hidden = false; marking = false; store(KEY, state); render(); }

  app.addEventListener('click', function (e) {
    var target = e.target.closest('button');
    if (!target || target.disabled) return;
    if (target.dataset.fish) clickFish(Number(target.dataset.fish));
    else if (target.dataset.do && actions[target.dataset.do]) actions[target.dataset.do]();
  });

  app.addEventListener('change', function (e) {
    var field = e.target;
    if (field.dataset.trait) {
      if (field.value) state.traits[field.dataset.trait] = Number(field.value); else delete state.traits[field.dataset.trait];
      store(KEY, state); render();
    } else if (field.dataset.black) {
      state.black[field.dataset.black] = field.dataset.black === 'points' ? Math.round(Number(field.value)) || 0 : field.value.trim();
      store(KEY, state);
    }
  });

  app.addEventListener('submit', function (e) {
    e.preventDefault();
    var data = new FormData(e.target);
    if (e.target.dataset.form === 'ask') {
      var id = ask.id;
      ask = null;
      change(function (g) { pick(g, id, { evil: data.get('evil') === '1', trait: data.get('trait'), points: data.get('points') }); });
    } else {
      var list = load(RECORDS, []);
      if (!Array.isArray(list)) list = [];
      list.push({ name: String(data.get('player')).trim(), score: state.score });
      list.sort(function (a, b) { return b.score - a.score; });
      store(RECORDS, list.slice(0, 10));
      state.saved = true;
      store(KEY, state); render();
    }
  });

  render();
})(this);
