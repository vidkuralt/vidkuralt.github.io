/* Ribe: helper for playing the board game over a call.
   One person is the game master ("setter" in the code) and sets the evil fish, the other is the player and
   picks. After a round they swap roles; "match" keeps the totals of both. Each uses this page on their own
   device; nothing is sent anywhere. The setter's page knows the secrets and applies the rules by itself.
   The player's page does not know them, so it asks what the setter said and then applies the same rules.

   The rules part emits notes as keys with parameters, so the same engine works in every language;
   the page part turns those keys into text with the STRINGS table below. */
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
    if (s.shield) notes.push({ k: 'shieldUsed' });
    s.shield = false;
    s.gone[id] = 'picked';
    delete s.suspects[id];

    if (facts.trait) s.usedTraits[facts.trait] = id;
    if (facts.trait === 'X') { s.lives++; notes.push({ k: 'traitX' }); }

    var loses = color === 'red' ? !evil : evil;
    var saved = loses && s.lives > 0;
    if (saved) { s.lives--; loses = false; notes.push({ k: 'savedByLife' }); }

    /* 1. The yellow or orange fish picked just before */
    if (s.pending === 'yellow') {
      if (!evil) { s.score -= 25; notes.push({ k: 'yellowMinus' }); }
      else if (!loses) { s.score += 25; notes.push({ k: 'yellowPlus' }); }
    } else if (s.pending === 'orange') {
      if (!evil) { s.score -= 10; notes.push({ k: 'orangeMinus' }); }
      else if (loses) { s.score += 10; notes.push({ k: 'orangePlus' }); }
    }
    s.pending = null;

    /* 2. The trait works on the points collected so far */
    if (facts.trait === 'K') { s.score *= 2; notes.push({ k: 'traitK' }); }
    if (facts.trait === 'Z') { s.score = s.score ? -s.score : 0; notes.push({ k: 'traitZ' }); }
    if (facts.trait === 'Y') notes.push({ k: s.mode === 'setter' ? 'traitYSetter' : 'traitYPlayer' });

    /* 3. The fish itself */
    if (!loses && !saved) {
      var points = color === 'black' ? (Number(facts.points) || 0) : POINTS[color];
      s.score += points;
      if (points) notes.push({ k: 'points', points: points });
      if (color === 'green') { s.shield = true; notes.push({ k: 'greenShield' }); }
      if (color === 'yellow' || color === 'orange') { s.pending = color; notes.push({ k: 'pending' }); }
      if (color === 'black' && s.black.text) notes.push({ k: 'blackRule', text: s.black.text });
      if (color === 'gray' && alive(s).length) s.prompt = { type: 'kill', need: Math.min(3, alive(s).length), chosen: [] };
      if (color === 'blue') {
        notes.push({ k: 'blueMoreEvil' });
        if (s.mode === 'setter' && evilCandidates(s).length) s.prompt = { type: 'evil' };
      }
    }
    if (loses) { s.phase = 'over'; s.result = 'lost'; notes.push({ k: 'gameOver' }); }

    s.last = [{ k: 'fishIs', id: id, kind: canBeEvil(id) ? (evil ? 'evil' : 'friendly') : '' }].concat(notes);
    s.log.unshift({ id: id, notes: s.last.slice(), change: s.score - before, score: s.score });
    finishIfEmpty(s);
    return s;
  }

  function kill(s, ids) {
    ids.forEach(function (id) { s.gone[id] = 'killed'; delete s.suspects[id]; });
    s.prompt = null;
    s.last = [{ k: 'killed', ids: ids.slice() }];
    s.log.unshift({ id: null, notes: s.last.slice(), change: 0, score: s.score });
    finishIfEmpty(s);
    return s;
  }

  function addEvil(s, id) {
    s.evil[id] = true;
    s.prompt = null;
    /* The setter must announce a new evil fish only if it is red, blue or green */
    s.last = [{ k: isMixed(id) ? 'newEvilMixed' : 'newEvilWhite' }];
    s.log.unshift({ id: null, notes: [{ k: 'newEvilLog', id: id }], change: 0, score: s.score });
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

  /* ---------- Text ---------- */

  var STRINGS = {
    sl: {
      pointsUnit: 'T',
      colors: { white: 'bela', gray: 'siva', red: 'rdeča', blue: 'modra', green: 'zelena', yellow: 'rumena', orange: 'oranžna', black: 'črna' },
      traits: { X: 'dodatno življenje', Y: 'namig', K: 'krompir riba', Z: 'riba zmešnjav' },
      roleQuestion: 'Kdo si v prvi rundi?',
      roleHint: 'Drugi naj izbere drugo vlogo. Po vsaki rundi vlogi zamenjata.',
      player: 'Igralec',
      playerDesc: 'Izbiraš ribe. Po vsaki izbiri vneseš, kaj je povedal game master, stran pa šteje točke.',
      setter: 'Game master',
      setterDesc: 'Določiš zlobne ribe in vodiš igro. Stran sama uporabi pravila in ti pove, kaj sporočiti igralcu.',
      setupPick: 'Klikni ribe, ki naj bodo zlobne.',
      setupCounts: function (w, m) { return 'Bele: ' + w + ' od 3. Rdeče, modre in zelene: ' + m + ' od 2.'; },
      none: 'brez',
      blackRuleLabel: 'Pravilo za črno ribo (neobvezno)',
      blackPointsLabel: 'Točke za črno ribo',
      start: 'Začni igro',
      drawAll: 'Izžrebaj vse',
      back: 'Nazaj',
      roundIs: function (n, mode) { return 'Runda ' + n + '</b>: si ' + (mode === 'setter' ? 'game master' : 'igralec'); },
      totals: function (me, them) { return 'Skupaj: ti <b>' + me + ' T</b>, soigralec <b>' + them + ' T</b>'; },
      grayKills: function (n) { return 'Siva ubije ' + n + (n === 1 ? ' ribo' : n === 2 ? ' ribi' : ' ribe') + '.'; },
      graySetter: 'Izžrebaj jih in jih povej igralcu.',
      grayPlayer: 'Klikni tiste, ki jih pove game master.',
      chosen: function (list) { return 'Izbrano: ' + (list || 'nič') + '.'; },
      draw: 'Izžrebaj',
      confirmChosen: 'Potrdi izbrane',
      clickNewEvil: 'Klikni ribo, ki naj postane zlobna.',
      lostSetter: 'Igralec je izgubil.',
      lostPlayer: 'Izgubil si.',
      ended: 'Konec igre.',
      resultIs: function (score) { return 'Rezultat: ' + score + ' T.'; },
      nextRound: 'Naslednja runda: zamenjajta vlogi',
      nameLabel: 'Ime',
      saveRecord: 'Vpiši med rekorde',
      idleSetter: 'Ko igralec pove številko ribe, jo klikni.',
      idlePlayer: 'Povej številko ribe in jo klikni.',
      askTitle: function (id, color) { return 'Riba ' + id + ' (' + color + '): kaj je povedal game master?'; },
      friendly: 'Prijazna',
      friendlyRed: 'Prijazna (izgubiš)',
      evil: 'Zlobna (izgubiš)',
      evilRed: 'Zlobna (5 T)',
      shieldAsk: 'Zaradi zelene velja za prijazno',
      shieldAskRed: ', zato z rdečo izgubiš',
      noTrait: 'Brez lastnosti',
      blackPointsAsk: 'Točke črne ribe',
      confirm: 'Potrdi',
      cancel: 'Prekliči',
      livesLeft: function (n) { return 'Dodatno življenje: ' + n; },
      nextFriendly: 'Naslednja je prijazna',
      yellowWaits: 'Rumena čaka',
      orangeWaits: 'Oranžna čaka',
      fishLeft: function (n) { return 'Rib v igri: <b>' + n + '</b>'; },
      evilLeft: function (n) { return ', zlobnih: <b>' + n + '</b>'; },
      undo: 'Razveljavi',
      hideEvil: 'Skrij zlobne',
      markSuspects: 'Označi sumljive',
      stop: 'Končaj igro',
      newGame: 'Nova igra',
      confirmNew: 'Klikni še enkrat za novo igro',
      logTitle: 'Potek igre',
      records: 'Rekordi',
      recordsNote: '(na tej napravi)',
      fishAria: function (id, color) { return 'Riba ' + id + ', ' + color; },
      ariaPicked: ', že izbrana',
      ariaKilled: ', ubita',
      ariaEvil: ', zlobna',
      ariaTrait: function (t) { return ', lastnost ' + t; },
      ariaSuspect: ', sumljiva',
      notes: {
        shieldUsed: 'zaščita zelene je porabljena',
        traitX: 'X: dodatno življenje',
        savedByLife: 'rešilo te je dodatno življenje',
        yellowMinus: 'rumena od prej: −25 T',
        yellowPlus: 'rumena od prej: +25 T',
        orangeMinus: 'oranžna od prej: −10 T',
        orangePlus: 'oranžna od prej: +10 T',
        traitK: 'K: točke so podvojene',
        traitZ: 'Z: predznak točk je zamenjan',
        traitYSetter: 'Y: daj namig',
        traitYPlayer: 'Y: dobiš namig',
        points: function (n) { return signed(n) + ' T'; },
        greenShield: 'naslednja riba je prijazna',
        pending: 'o točkah odloči naslednja riba',
        blackRule: function (text) { return 'pravilo: ' + text; },
        blueMoreEvil: 'zlobna postane še ena riba',
        gameOver: 'konec igre',
        fishIs: function (id, kind) { return 'Riba ' + id + (kind ? (kind === 'evil' ? ' je zlobna' : ' je prijazna') : ''); },
        killed: function (list) { return 'Ubite ribe: ' + list; },
        newEvilMixed: 'Povej: nova zlobna riba je med rdečimi, modrimi in zelenimi',
        newEvilWhite: 'Nova zlobna riba je bela. Tega ti ni treba povedati.',
        newEvilLog: function (id) { return 'Nova zlobna: ' + id; }
      }
    },

    en: {
      pointsUnit: 'pt',
      colors: { white: 'white', gray: 'gray', red: 'red', blue: 'blue', green: 'green', yellow: 'yellow', orange: 'orange', black: 'black' },
      traits: { X: 'extra life', Y: 'hint', K: 'potato fish', Z: 'fish of confusion' },
      roleQuestion: 'Who are you in the first round?',
      roleHint: 'The other one takes the other role. You swap roles after every round.',
      player: 'Player',
      playerDesc: 'You pick the fish. After every pick you enter what the game master said, and the page keeps the score.',
      setter: 'Game master',
      setterDesc: 'You set the evil fish and run the game. The page applies the rules itself and tells you what to say.',
      setupPick: 'Click the fish that are to be evil.',
      setupCounts: function (w, m) { return 'White: ' + w + ' of 3. Red, blue and green: ' + m + ' of 2.'; },
      none: 'none',
      blackRuleLabel: 'Rule for the black fish (optional)',
      blackPointsLabel: 'Points for the black fish',
      start: 'Start the game',
      drawAll: 'Draw at random',
      back: 'Back',
      roundIs: function (n, mode) { return 'Round ' + n + '</b>: you are the ' + (mode === 'setter' ? 'game master' : 'player'); },
      totals: function (me, them) { return 'Totals: you <b>' + me + ' pt</b>, the other player <b>' + them + ' pt</b>'; },
      grayKills: function (n) { return 'The gray fish kills ' + n + (n === 1 ? ' fish' : ' fish') + '.'; },
      graySetter: 'Draw them at random and tell the player.',
      grayPlayer: 'Click the ones the game master says.',
      chosen: function (list) { return 'Chosen: ' + (list || 'none') + '.'; },
      draw: 'Draw at random',
      confirmChosen: 'Confirm',
      clickNewEvil: 'Click the fish that becomes evil.',
      lostSetter: 'The player has lost.',
      lostPlayer: 'You have lost.',
      ended: 'The game is over.',
      resultIs: function (score) { return 'Result: ' + score + ' pt.'; },
      nextRound: 'Next round: swap roles',
      nameLabel: 'Name',
      saveRecord: 'Add to the records',
      idleSetter: 'When the player says a number, click that fish.',
      idlePlayer: 'Say a number out loud and click that fish.',
      askTitle: function (id, color) { return 'Fish ' + id + ' (' + color + '): what did the game master say?'; },
      friendly: 'Friendly',
      friendlyRed: 'Friendly (you lose)',
      evil: 'Evil (you lose)',
      evilRed: 'Evil (5 pt)',
      shieldAsk: 'The green fish makes it count as friendly',
      shieldAskRed: ', so a red one makes you lose',
      noTrait: 'No trait',
      blackPointsAsk: 'Points of the black fish',
      confirm: 'Confirm',
      cancel: 'Cancel',
      livesLeft: function (n) { return 'Extra lives: ' + n; },
      nextFriendly: 'The next one is friendly',
      yellowWaits: 'Yellow is waiting',
      orangeWaits: 'Orange is waiting',
      fishLeft: function (n) { return 'Fish left: <b>' + n + '</b>'; },
      evilLeft: function (n) { return ', evil: <b>' + n + '</b>'; },
      undo: 'Undo',
      hideEvil: 'Hide the evil fish',
      markSuspects: 'Mark suspects',
      stop: 'End the game',
      newGame: 'New game',
      confirmNew: 'Click again to start a new game',
      logTitle: 'What happened',
      records: 'Records',
      recordsNote: '(on this device)',
      fishAria: function (id, color) { return 'Fish ' + id + ', ' + color; },
      ariaPicked: ', already picked',
      ariaKilled: ', killed',
      ariaEvil: ', evil',
      ariaTrait: function (t) { return ', trait ' + t; },
      ariaSuspect: ', suspect',
      notes: {
        shieldUsed: 'the green fish\u2019s protection is used up',
        traitX: 'X: extra life',
        savedByLife: 'an extra life saved you',
        yellowMinus: 'yellow before it: −25 pt',
        yellowPlus: 'yellow before it: +25 pt',
        orangeMinus: 'orange before it: −10 pt',
        orangePlus: 'orange before it: +10 pt',
        traitK: 'K: points doubled',
        traitZ: 'Z: the sign of the points is flipped',
        traitYSetter: 'Y: give a hint',
        traitYPlayer: 'Y: you get a hint',
        points: function (n) { return signed(n) + ' pt'; },
        greenShield: 'the next fish is friendly',
        pending: 'the next fish decides the points',
        blackRule: function (text) { return 'rule: ' + text; },
        blueMoreEvil: 'one more fish becomes evil',
        gameOver: 'the game is over',
        fishIs: function (id, kind) { return 'Fish ' + id + (kind ? (kind === 'evil' ? ' is evil' : ' is friendly') : ''); },
        killed: function (list) { return 'Killed fish: ' + list; },
        newEvilMixed: 'Say it: the new evil fish is a red, blue or green one',
        newEvilWhite: 'The new evil fish is white. You do not have to say anything.',
        newEvilLog: function (id) { return 'New evil fish: ' + id; }
      }
    },

    de: {
      pointsUnit: 'P',
      colors: { white: 'weiß', gray: 'grau', red: 'rot', blue: 'blau', green: 'grün', yellow: 'gelb', orange: 'orange', black: 'schwarz' },
      traits: { X: 'Extraleben', Y: 'Hinweis', K: 'Kartoffelfisch', Z: 'Wirrwarrfisch' },
      roleQuestion: 'Wer bist du in der ersten Runde?',
      roleHint: 'Die andere Person nimmt die andere Rolle. Nach jeder Runde tauscht ihr.',
      player: 'Spieler',
      playerDesc: 'Du wählst die Fische. Nach jeder Wahl trägst du ein, was der Game Master gesagt hat, und die Seite zählt die Punkte.',
      setter: 'Game Master',
      setterDesc: 'Du legst die bösen Fische fest und führst durch das Spiel. Die Seite wendet die Regeln selbst an und sagt dir, was du ansagen musst.',
      setupPick: 'Klicke die Fische an, die böse sein sollen.',
      setupCounts: function (w, m) { return 'Weiß: ' + w + ' von 3. Rot, blau und grün: ' + m + ' von 2.'; },
      none: 'keine',
      blackRuleLabel: 'Regel für den schwarzen Fisch (optional)',
      blackPointsLabel: 'Punkte für den schwarzen Fisch',
      start: 'Spiel starten',
      drawAll: 'Zufällig auslosen',
      back: 'Zurück',
      roundIs: function (n, mode) { return 'Runde ' + n + '</b>: du bist ' + (mode === 'setter' ? 'Game Master' : 'Spieler'); },
      totals: function (me, them) { return 'Gesamt: du <b>' + me + ' P</b>, Mitspieler <b>' + them + ' P</b>'; },
      grayKills: function (n) { return 'Der graue Fisch tötet ' + n + (n === 1 ? ' Fisch' : ' Fische') + '.'; },
      graySetter: 'Lose sie aus und sage sie dem Spieler.',
      grayPlayer: 'Klicke die an, die der Game Master nennt.',
      chosen: function (list) { return 'Gewählt: ' + (list || 'nichts') + '.'; },
      draw: 'Auslosen',
      confirmChosen: 'Auswahl bestätigen',
      clickNewEvil: 'Klicke den Fisch an, der böse wird.',
      lostSetter: 'Der Spieler hat verloren.',
      lostPlayer: 'Du hast verloren.',
      ended: 'Spiel beendet.',
      resultIs: function (score) { return 'Ergebnis: ' + score + ' P.'; },
      nextRound: 'Nächste Runde: Rollen tauschen',
      nameLabel: 'Name',
      saveRecord: 'In die Rekorde eintragen',
      idleSetter: 'Wenn der Spieler eine Nummer nennt, klicke den Fisch an.',
      idlePlayer: 'Nenne eine Nummer und klicke den Fisch an.',
      askTitle: function (id, color) { return 'Fisch ' + id + ' (' + color + '): was hat der Game Master gesagt?'; },
      friendly: 'Freundlich',
      friendlyRed: 'Freundlich (du verlierst)',
      evil: 'Böse (du verlierst)',
      evilRed: 'Böse (5 P)',
      shieldAsk: 'Wegen des grünen Fisches gilt er als freundlich',
      shieldAskRed: ', deshalb verlierst du mit einem roten',
      noTrait: 'Keine Eigenschaft',
      blackPointsAsk: 'Punkte des schwarzen Fisches',
      confirm: 'Bestätigen',
      cancel: 'Abbrechen',
      livesLeft: function (n) { return 'Extraleben: ' + n; },
      nextFriendly: 'Der nächste ist freundlich',
      yellowWaits: 'Gelb wartet',
      orangeWaits: 'Orange wartet',
      fishLeft: function (n) { return 'Fische im Spiel: <b>' + n + '</b>'; },
      evilLeft: function (n) { return ', böse: <b>' + n + '</b>'; },
      undo: 'Rückgängig',
      hideEvil: 'Böse verbergen',
      markSuspects: 'Verdächtige markieren',
      stop: 'Spiel beenden',
      newGame: 'Neues Spiel',
      confirmNew: 'Noch einmal klicken für ein neues Spiel',
      logTitle: 'Spielverlauf',
      records: 'Rekorde',
      recordsNote: '(auf diesem Gerät)',
      fishAria: function (id, color) { return 'Fisch ' + id + ', ' + color; },
      ariaPicked: ', schon gewählt',
      ariaKilled: ', getötet',
      ariaEvil: ', böse',
      ariaTrait: function (t) { return ', Eigenschaft ' + t; },
      ariaSuspect: ', verdächtig',
      notes: {
        shieldUsed: 'der Schutz des grünen Fisches ist aufgebraucht',
        traitX: 'X: Extraleben',
        savedByLife: 'ein Extraleben hat dich gerettet',
        yellowMinus: 'gelb davor: −25 P',
        yellowPlus: 'gelb davor: +25 P',
        orangeMinus: 'orange davor: −10 P',
        orangePlus: 'orange davor: +10 P',
        traitK: 'K: Punkte verdoppelt',
        traitZ: 'Z: das Vorzeichen der Punkte ist getauscht',
        traitYSetter: 'Y: gib einen Hinweis',
        traitYPlayer: 'Y: du bekommst einen Hinweis',
        points: function (n) { return signed(n) + ' P'; },
        greenShield: 'der nächste Fisch ist freundlich',
        pending: 'über die Punkte entscheidet der nächste Fisch',
        blackRule: function (text) { return 'Regel: ' + text; },
        blueMoreEvil: 'ein weiterer Fisch wird böse',
        gameOver: 'Spiel beendet',
        fishIs: function (id, kind) { return 'Fisch ' + id + (kind ? (kind === 'evil' ? ' ist böse' : ' ist freundlich') : ''); },
        killed: function (list) { return 'Getötete Fische: ' + list; },
        newEvilMixed: 'Sage an: der neue böse Fisch ist rot, blau oder grün',
        newEvilWhite: 'Der neue böse Fisch ist weiß. Das musst du nicht ansagen.',
        newEvilLog: function (id) { return 'Neuer böser Fisch: ' + id; }
      }
    },

    cs: {
      pointsUnit: 'b',
      colors: { white: 'bílá', gray: 'šedá', red: 'červená', blue: 'modrá', green: 'zelená', yellow: 'žlutá', orange: 'oranžová', black: 'černá' },
      traits: { X: 'život navíc', Y: 'nápověda', K: 'bramborová ryba', Z: 'ryba zmatku' },
      roleQuestion: 'Kdo jsi v prvním kole?',
      roleHint: 'Ten druhý si vezme druhou roli. Po každém kole si role vyměníte.',
      player: 'Hráč',
      playerDesc: 'Vybíráš ryby. Po každém výběru zadáš, co řekl game master, a stránka počítá body.',
      setter: 'Game master',
      setterDesc: 'Určíš zlé ryby a vedeš hru. Stránka sama použije pravidla a řekne ti, co máš hráči oznámit.',
      setupPick: 'Klikni na ryby, které mají být zlé.',
      setupCounts: function (w, m) { return 'Bílé: ' + w + ' ze 3. Červené, modré a zelené: ' + m + ' ze 2.'; },
      none: 'žádná',
      blackRuleLabel: 'Pravidlo pro černou rybu (nepovinné)',
      blackPointsLabel: 'Body za černou rybu',
      start: 'Začít hru',
      drawAll: 'Vylosovat vše',
      back: 'Zpět',
      roundIs: function (n, mode) { return 'Kolo ' + n + '</b>: jsi ' + (mode === 'setter' ? 'game master' : 'hráč'); },
      totals: function (me, them) { return 'Celkem: ty <b>' + me + ' b</b>, spoluhráč <b>' + them + ' b</b>'; },
      grayKills: function (n) { return 'Šedá ryba zabije ' + n + (n === 1 ? ' rybu' : n < 5 ? ' ryby' : ' ryb') + '.'; },
      graySetter: 'Vylosuj je a řekni je hráči.',
      grayPlayer: 'Klikni na ty, které řekne game master.',
      chosen: function (list) { return 'Vybráno: ' + (list || 'nic') + '.'; },
      draw: 'Vylosovat',
      confirmChosen: 'Potvrdit výběr',
      clickNewEvil: 'Klikni na rybu, která se stane zlou.',
      lostSetter: 'Hráč prohrál.',
      lostPlayer: 'Prohrál jsi.',
      ended: 'Konec hry.',
      resultIs: function (score) { return 'Výsledek: ' + score + ' b.'; },
      nextRound: 'Další kolo: vyměňte si role',
      nameLabel: 'Jméno',
      saveRecord: 'Zapsat mezi rekordy',
      idleSetter: 'Když hráč řekne číslo ryby, klikni na ni.',
      idlePlayer: 'Řekni číslo ryby a klikni na ni.',
      askTitle: function (id, color) { return 'Ryba ' + id + ' (' + color + '): co řekl game master?'; },
      friendly: 'Přátelská',
      friendlyRed: 'Přátelská (prohraješ)',
      evil: 'Zlá (prohraješ)',
      evilRed: 'Zlá (5 b)',
      shieldAsk: 'Kvůli zelené platí za přátelskou',
      shieldAskRed: ', takže s červenou prohraješ',
      noTrait: 'Bez vlastnosti',
      blackPointsAsk: 'Body černé ryby',
      confirm: 'Potvrdit',
      cancel: 'Zrušit',
      livesLeft: function (n) { return 'Život navíc: ' + n; },
      nextFriendly: 'Další je přátelská',
      yellowWaits: 'Žlutá čeká',
      orangeWaits: 'Oranžová čeká',
      fishLeft: function (n) { return 'Ryb ve hře: <b>' + n + '</b>'; },
      evilLeft: function (n) { return ', zlých: <b>' + n + '</b>'; },
      undo: 'Zpět',
      hideEvil: 'Skrýt zlé',
      markSuspects: 'Označit podezřelé',
      stop: 'Ukončit hru',
      newGame: 'Nová hra',
      confirmNew: 'Klikni znovu pro novou hru',
      logTitle: 'Průběh hry',
      records: 'Rekordy',
      recordsNote: '(na tomto zařízení)',
      fishAria: function (id, color) { return 'Ryba ' + id + ', ' + color; },
      ariaPicked: ', už vybraná',
      ariaKilled: ', zabitá',
      ariaEvil: ', zlá',
      ariaTrait: function (t) { return ', vlastnost ' + t; },
      ariaSuspect: ', podezřelá',
      notes: {
        shieldUsed: 'ochrana zelené je vyčerpaná',
        traitX: 'X: život navíc',
        savedByLife: 'zachránil tě život navíc',
        yellowMinus: 'žlutá předtím: −25 b',
        yellowPlus: 'žlutá předtím: +25 b',
        orangeMinus: 'oranžová předtím: −10 b',
        orangePlus: 'oranžová předtím: +10 b',
        traitK: 'K: body jsou zdvojnásobené',
        traitZ: 'Z: znaménko bodů je obrácené',
        traitYSetter: 'Y: dej nápovědu',
        traitYPlayer: 'Y: dostaneš nápovědu',
        points: function (n) { return signed(n) + ' b'; },
        greenShield: 'další ryba je přátelská',
        pending: 'o bodech rozhodne další ryba',
        blackRule: function (text) { return 'pravidlo: ' + text; },
        blueMoreEvil: 'zlou se stane ještě jedna ryba',
        gameOver: 'konec hry',
        fishIs: function (id, kind) { return 'Ryba ' + id + (kind ? (kind === 'evil' ? ' je zlá' : ' je přátelská') : ''); },
        killed: function (list) { return 'Zabité ryby: ' + list; },
        newEvilMixed: 'Řekni: nová zlá ryba je červená, modrá nebo zelená',
        newEvilWhite: 'Nová zlá ryba je bílá. To říkat nemusíš.',
        newEvilLog: function (id) { return 'Nová zlá: ' + id; }
      }
    },

    pl: {
      pointsUnit: 'pkt',
      colors: { white: 'biała', gray: 'szara', red: 'czerwona', blue: 'niebieska', green: 'zielona', yellow: 'żółta', orange: 'pomarańczowa', black: 'czarna' },
      traits: { X: 'dodatkowe życie', Y: 'podpowiedź', K: 'ryba ziemniak', Z: 'ryba zamętu' },
      roleQuestion: 'Kim jesteś w pierwszej rundzie?',
      roleHint: 'Druga osoba bierze drugą rolę. Po każdej rundzie zamieniacie się rolami.',
      player: 'Gracz',
      playerDesc: 'Wybierasz ryby. Po każdym wyborze wpisujesz, co powiedział game master, a strona liczy punkty.',
      setter: 'Game master',
      setterDesc: 'Ustalasz złe ryby i prowadzisz grę. Strona sama stosuje zasady i mówi ci, co przekazać graczowi.',
      setupPick: 'Kliknij ryby, które mają być złe.',
      setupCounts: function (w, m) { return 'Białe: ' + w + ' z 3. Czerwone, niebieskie i zielone: ' + m + ' z 2.'; },
      none: 'brak',
      blackRuleLabel: 'Zasada dla czarnej ryby (opcjonalnie)',
      blackPointsLabel: 'Punkty za czarną rybę',
      start: 'Zacznij grę',
      drawAll: 'Wylosuj wszystko',
      back: 'Wstecz',
      roundIs: function (n, mode) { return 'Runda ' + n + '</b>: jesteś ' + (mode === 'setter' ? 'game masterem' : 'graczem'); },
      totals: function (me, them) { return 'Razem: ty <b>' + me + ' pkt</b>, współgracz <b>' + them + ' pkt</b>'; },
      grayKills: function (n) { return 'Szara ryba zabija ' + n + (n === 1 ? ' rybę' : n < 5 ? ' ryby' : ' ryb') + '.'; },
      graySetter: 'Wylosuj je i powiedz graczowi.',
      grayPlayer: 'Kliknij te, które poda game master.',
      chosen: function (list) { return 'Wybrane: ' + (list || 'nic') + '.'; },
      draw: 'Wylosuj',
      confirmChosen: 'Potwierdź wybór',
      clickNewEvil: 'Kliknij rybę, która stanie się zła.',
      lostSetter: 'Gracz przegrał.',
      lostPlayer: 'Przegrałeś.',
      ended: 'Koniec gry.',
      resultIs: function (score) { return 'Wynik: ' + score + ' pkt.'; },
      nextRound: 'Następna runda: zamieńcie się rolami',
      nameLabel: 'Imię',
      saveRecord: 'Wpisz do rekordów',
      idleSetter: 'Gdy gracz poda numer ryby, kliknij ją.',
      idlePlayer: 'Podaj numer ryby i kliknij ją.',
      askTitle: function (id, color) { return 'Ryba ' + id + ' (' + color + '): co powiedział game master?'; },
      friendly: 'Przyjazna',
      friendlyRed: 'Przyjazna (przegrywasz)',
      evil: 'Zła (przegrywasz)',
      evilRed: 'Zła (5 pkt)',
      shieldAsk: 'Przez zieloną liczy się jako przyjazna',
      shieldAskRed: ', więc z czerwoną przegrywasz',
      noTrait: 'Bez cechy',
      blackPointsAsk: 'Punkty czarnej ryby',
      confirm: 'Potwierdź',
      cancel: 'Anuluj',
      livesLeft: function (n) { return 'Dodatkowe życie: ' + n; },
      nextFriendly: 'Następna jest przyjazna',
      yellowWaits: 'Żółta czeka',
      orangeWaits: 'Pomarańczowa czeka',
      fishLeft: function (n) { return 'Ryb w grze: <b>' + n + '</b>'; },
      evilLeft: function (n) { return ', złych: <b>' + n + '</b>'; },
      undo: 'Cofnij',
      hideEvil: 'Ukryj złe',
      markSuspects: 'Oznacz podejrzane',
      stop: 'Zakończ grę',
      newGame: 'Nowa gra',
      confirmNew: 'Kliknij jeszcze raz, by zacząć nową grę',
      logTitle: 'Przebieg gry',
      records: 'Rekordy',
      recordsNote: '(na tym urządzeniu)',
      fishAria: function (id, color) { return 'Ryba ' + id + ', ' + color; },
      ariaPicked: ', już wybrana',
      ariaKilled: ', zabita',
      ariaEvil: ', zła',
      ariaTrait: function (t) { return ', cecha ' + t; },
      ariaSuspect: ', podejrzana',
      notes: {
        shieldUsed: 'ochrona zielonej została zużyta',
        traitX: 'X: dodatkowe życie',
        savedByLife: 'uratowało cię dodatkowe życie',
        yellowMinus: 'żółta wcześniej: −25 pkt',
        yellowPlus: 'żółta wcześniej: +25 pkt',
        orangeMinus: 'pomarańczowa wcześniej: −10 pkt',
        orangePlus: 'pomarańczowa wcześniej: +10 pkt',
        traitK: 'K: punkty podwojone',
        traitZ: 'Z: znak punktów zamieniony',
        traitYSetter: 'Y: daj podpowiedź',
        traitYPlayer: 'Y: dostajesz podpowiedź',
        points: function (n) { return signed(n) + ' pkt'; },
        greenShield: 'następna ryba jest przyjazna',
        pending: 'o punktach decyduje następna ryba',
        blackRule: function (text) { return 'zasada: ' + text; },
        blueMoreEvil: 'złą staje się jeszcze jedna ryba',
        gameOver: 'koniec gry',
        fishIs: function (id, kind) { return 'Ryba ' + id + (kind ? (kind === 'evil' ? ' jest zła' : ' jest przyjazna') : ''); },
        killed: function (list) { return 'Zabite ryby: ' + list; },
        newEvilMixed: 'Powiedz: nowa zła ryba jest czerwona, niebieska lub zielona',
        newEvilWhite: 'Nowa zła ryba jest biała. Tego nie musisz mówić.',
        newEvilLog: function (id) { return 'Nowa zła: ' + id; }
      }
    }
  };

  /* ---------- Page ---------- */

  var app = document.getElementById('ribe-app');
  if (!app) return;

  var LANG = STRINGS[app.getAttribute('data-lang')] ? app.getAttribute('data-lang') : 'sl';
  var T = STRINGS[LANG];
  var NAMES = T.colors;
  var TRAIT_NAMES = T.traits;

  /* Turns one note from the rules into text */
  function noteText(note) {
    var value = T.notes[note.k];
    if (typeof value === 'function') {
      if (note.k === 'points') return value(note.points);
      if (note.k === 'blackRule') return value(note.text);
      if (note.k === 'fishIs') return value(note.id, note.kind);
      if (note.k === 'killed') return value(note.ids.join(', '));
      if (note.k === 'newEvilLog') return value(note.id);
      return value();
    }
    return value || '';
  }

  function notesText(notes) {
    return (notes || []).map(noteText).filter(Boolean).join(' · ');
  }

  /* Position (per cent of the board) and tilt of each fish, as on the printed sheet */
  var PLACES = [[4.5,4,28],[20.2,4.7,12],[39.6,11.3,-7],[60.2,1.3,12],[79.7,.3,12],[4.6,25,-17],[25.5,22.5,-16],[47.7,24.8,-14],
    [65.1,20.3,-17],[81.6,18.5,40],[57.7,39.2,12],[78.1,38.2,38],[3.9,47.7,12],[16.3,35.3,28],[33.1,42,-12],[.6,74.5,12],[12.9,61.3,12],
    [20.9,77.8,12],[37.8,82.7,12],[50.1,70.3,12],[67.6,73.7,12],[66.5,52.2,-14],[86.5,66.2,12],[46.1,53.3,12],[32.9,63.7,35],[82.7,81.8,33]];

  var KEY = 'ribe-game-2', RECORDS = 'ribe-records';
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
    var label = T.fishAria(id, NAMES[color]) + (gone === 'picked' ? T.ariaPicked : gone ? T.ariaKilled : '') +
      (evil ? T.ariaEvil : '') + (trait ? T.ariaTrait(trait) : '') + (s.suspects[id] ? T.ariaSuspect : '');
    return '<button type="button" class="ribe-fish ribe-fish--' + color + (gone ? ' is-gone' : '') + (evil ? ' is-evil' : '') +
      (chosen || asked ? ' is-chosen' : '') + (blocked && !gone ? ' is-blocked' : '') + '" data-fish="' + id + '" style="--x:' + place[0] + '%;--y:' + place[1] +
      '%;--tilt:' + place[2] + 'deg" aria-label="' + esc(label) + '"' + (blocked ? ' disabled' : '') + '>' +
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
    return '<p><b>' + T.roleQuestion + '</b> ' + T.roleHint + '</p><div class="ribe-roles">' +
      '<button type="button" class="ribe-role" data-do="role-player"><b>' + T.player + '</b><span>' + T.playerDesc + '</span></button>' +
      '<button type="button" class="ribe-role" data-do="role-setter"><b>' + T.setter + '</b><span>' + T.setterDesc + '</span></button></div>' + recordsView();
  }

  function setupView() {
    var c = counts(state);
    var options = function (t) {
      var out = '<option value="">' + T.none + '</option>';
      for (var i = 1; i <= COUNT; i++) {
        var other = traitOf(state, i);
        if (!other || other === t) out += '<option' + (state.traits[t] === i ? ' selected' : '') + '>' + i + '</option>';
      }
      return out;
    };
    return matchView() + '<p class="ribe-say"><b>' + T.setupPick + '</b> ' + T.setupCounts(c.white, c.mixed) + '</p>' + board() +
      '<div class="ribe-fields">' + TRAITS.map(function (t) {
        return '<label>' + t + ', ' + TRAIT_NAMES[t] + '<select data-trait="' + t + '">' + options(t) + '</select></label>';
      }).join('') +
      '<label class="ribe-wide">' + T.blackRuleLabel + '<input data-black="text" maxlength="120" value="' + esc(state.black.text) + '"></label>' +
      '<label>' + T.blackPointsLabel + '<input data-black="points" type="number" step="1" value="' + esc(state.black.points) + '"></label></div>' +
      '<div class="ribe-row">' + button('start', T.start, { main: true, off: c.white !== 3 || c.mixed !== 2 }) + button('draw-setup', T.drawAll) + button('leave', T.back) + '</div>';
  }

  function matchView() {
    var t = totals(state);
    return '<div class="ribe-match"><span><b>' + T.roundIs(state.match.round, state.mode) + '</span>' +
      '<span>' + T.totals(plain(t.me), plain(t.them)) + '</span></div>';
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
      return '<div class="ribe-say"><b>' + T.grayKills(s.prompt.need) + '</b> ' +
        (s.mode === 'setter' ? T.graySetter : T.grayPlayer) + ' ' + T.chosen(s.prompt.chosen.join(', ')) +
        '<div class="ribe-row">' + button('draw-kill', T.draw, { main: s.mode === 'setter' }) +
        button('kill', T.confirmChosen, { off: s.prompt.chosen.length !== s.prompt.need, main: s.mode === 'player' }) + '</div></div>';
    }
    if (s.prompt && s.prompt.type === 'evil') {
      return '<div class="ribe-say"><b>' + esc(notesText(s.last)) + '.</b> ' + T.clickNewEvil +
        '<div class="ribe-row">' + button('draw-evil', T.draw, { main: true }) + '</div></div>';
    }
    if (s.phase === 'over') {
      return '<div class="ribe-say"><b>' + (s.result === 'lost' ? (s.mode === 'setter' ? T.lostSetter : T.lostPlayer) : T.ended) + ' ' + T.resultIs(plain(s.score)) + '</b> ' + esc(notesText(s.last)) +
        '<div class="ribe-row">' + button('next', T.nextRound, { main: true }) + '</div>' +
        (s.saved ? '' : '<form class="ribe-row" data-form="record"><label class="ribe-inline">' + T.nameLabel + ' <input name="player" maxlength="30" required></label><button class="ribe-btn">' + T.saveRecord + '</button></form>') + '</div>';
    }
    if (s.last.length) return '<div class="ribe-say"><b>' + esc(notesText(s.last)) + '.</b></div>';
    return '<div class="ribe-say">' + (s.mode === 'setter' ? T.idleSetter : T.idlePlayer) + '</div>';
  }

  function askView() {
    var id = ask.id, color = COLORS[id];
    var radio = function (name, value, text, checked) {
      return '<label class="ribe-choice"><input type="radio" name="' + name + '" value="' + value + '"' + (checked ? ' checked' : '') + ' required>' + text + '</label>';
    };
    var out = '<form class="ribe-say" data-form="ask"><b>' + T.askTitle(id, NAMES[color]) + '</b>';
    if (canBeEvil(id) && !state.shield) out += '<div class="ribe-row">' + radio('evil', '0', color === 'red' ? T.friendlyRed : T.friendly) +
      radio('evil', '1', color === 'red' ? T.evilRed : T.evil) + '</div>';
    if (canBeEvil(id) && state.shield) out += '<div>' + T.shieldAsk + (color === 'red' ? T.shieldAskRed : '') + '.</div>';
    out += '<div class="ribe-row">' + radio('trait', '', T.noTrait, true) + TRAITS.filter(function (t) { return !state.usedTraits[t]; }).map(function (t) {
      return radio('trait', t, t + ', ' + TRAIT_NAMES[t]);
    }).join('') + '</div>';
    if (color === 'black') out += '<label class="ribe-inline">' + T.blackPointsAsk + ' <input name="points" type="number" step="1" value="0" required></label>';
    return out + '<div class="ribe-row"><button class="ribe-btn ribe-btn--main">' + T.confirm + '</button>' + button('cancel-ask', T.cancel) + '</div></form>';
  }

  function statusView() {
    var s = state, tags = [];
    if (s.lives) tags.push(T.livesLeft(s.lives));
    if (s.shield) tags.push(T.nextFriendly);
    if (s.pending) tags.push(s.pending === 'yellow' ? T.yellowWaits : T.orangeWaits);
    var left = alive(s).length;
    return '<div class="ribe-status"><div class="ribe-score">' + button('minus', '−') + '<span><b>' + plain(s.score) + '</b> ' + T.pointsUnit + '</span>' + button('plus', '+') + '</div>' +
      '<div>' + T.fishLeft(left) + (s.mode === 'setter' && !hidden ? T.evilLeft(alive(s).filter(function (id) { return s.evil[id]; }).length) : '') + '</div>' +
      tags.map(function (t) { return '<span class="ribe-tag">' + t + '</span>'; }).join('') + '</div>';
  }

  function playView() {
    var s = state;
    return matchView() + statusView() + '<div aria-live="polite">' + sayView() + '</div>' + board() +
      '<div class="ribe-row">' + button('undo', T.undo, { off: !history.length }) +
      (s.mode === 'setter' ? button('hide', T.hideEvil, { pressed: hidden }) : s.phase === 'play' ? button('mark', T.markSuspects, { pressed: marking }) : '') +
      (s.phase === 'play' ? button('stop', T.stop, { off: !!s.prompt || !!ask }) : '') +
      button('new', confirmNew ? T.confirmNew : T.newGame) + '</div>' +
      (s.log.length ? '<details class="ribe-details" open><summary>' + T.logTitle + '</summary><ol class="ribe-log">' + s.log.map(function (l) {
        return '<li><span>' + esc(notesText(l.notes)) + '</span><b>' + plain(l.score) + ' ' + T.pointsUnit + '</b></li>';
      }).join('') + '</ol></details>' : '') + recordsView();
  }

  function recordsView() {
    var list = load(RECORDS, []);
    if (!Array.isArray(list) || !list.length) return '';
    return '<div class="ribe-records"><b>' + T.records + '</b> ' + T.recordsNote + '<ol>' + list.map(function (r) {
      return '<li>' + esc(r.name) + ': <b>' + plain(Number(r.score) || 0) + ' ' + T.pointsUnit + '</b></li>';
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
