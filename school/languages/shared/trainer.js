/* Dictionary, flashcards and exercises shared by the Czech and Polish pages, for learners of either language.
   Each page sets data-lang on <html> and keeps its own CSV files beside index.html:
   words.csv, verbs.csv, numbers.csv, false_friends.csv. Edit those to change the content.
   slovenian_verbs.csv beside this script serves both pages. */
(function () {
  'use strict';

  var LANG = document.documentElement.dataset.lang; /* cs or pl */
  var CZ = LANG === 'cs';
  var LANGS = {
    cs: { locale: 'cs-CZ', keys: 'áčďéěíňóřšťúůýž', pronouns: ['já', 'ty', 'on / ona', 'my', 'vy', 'oni'] },
    pl: { locale: 'pl-PL', keys: 'ąćęłńóśźż', pronouns: ['ja', 'ty', 'on / ona', 'my', 'wy', 'oni'] },
    sl: { locale: 'sl-SI', keys: 'čšž', pronouns: ['jaz', 'ti', 'on / ona', 'midva', 'vidva', 'onadva', 'mi', 'vi', 'oni'] }
  };
  /* A mode is the interface language plus the language being learnt:
     sl = Slovenian speakers learn Czech/Polish, cs or pl = they learn Slovenian,
     en = English speakers learn Czech/Polish, en-sl = English speakers learn Slovenian. */
  var MODE_LIST = ['sl', LANG, 'en', 'en-sl'];
  var mode = 'sl', ui = 'sl', learn = LANG;
  /* order of the translations: Slovenian, Czech, Polish, English */
  var UI = ['sl', 'cs', 'pl', 'en'];
  var TEXT = {
    title: ['{X}-slovenski slovar A1\u2060–\u2060A2', 'Slovinsko-český slovník A1\u2060–\u2060A2', 'Słownik słoweńsko-polski A1\u2060–\u2060A2', '{E} dictionary A1\u2060–\u2060A2'],
    lead: ['{n} besed in fraz za prve pogovore, novice, pesmi in filme.', '{n} slov a frází pro první rozhovory, zprávy, písně a filmy.', '{n} słów i zwrotów do pierwszych rozmów, wiadomości, piosenek i filmów.', '{n} words and phrases for first conversations, news, songs and films.'],
    other: [CZ ? 'Poljsko-slovenski slovar' : 'Češko-slovenski slovar', 'Polština a slovinština', 'Czeski i słoweński', CZ ? 'Polish and Slovenian' : 'Czech and Slovenian'],
    slovar: ['Slovar', 'Slovník', 'Słownik', 'Dictionary'],
    kartice: ['Kartice', 'Kartičky', 'Fiszki', 'Flashcards'],
    vadnice: ['Vadnice', 'Cvičení', 'Ćwiczenia', 'Exercises'],
    stevila: ['Števila in ura', 'Čísla a čas', 'Liczby i czas', 'Numbers and time'],
    slovnica: ['Slovnica', 'Gramatika', 'Gramatyka', 'Grammar'],
    naprej: ['Naprej', 'Kam dál', 'Co dalej', 'Next steps'],
    searchHint: ['Išči v vseh jezikih, tudi brez strešic', 'Hledej ve všech jazycích, i bez háčků', 'Szukaj we wszystkich językach, też bez ogonków', 'Search in any language, accents optional'],
    topic: ['Tema', 'Téma', 'Temat', 'Topic'],
    all: ['Vse teme', 'Všechna témata', 'Wszystkie tematy', 'All topics'],
    direction: ['Smer', 'Směr', 'Kierunek', 'Direction'],
    dirFrom: ['razumevanje: {l} → pomen', 'porozumění: {l} → význam', 'rozumienie: {l} → znaczenie', 'understanding: {l} → meaning'],
    dirTo: ['govor: pomen → {l}', 'mluvení: význam → {l}', 'mówienie: znaczenie → {l}', 'speaking: meaning → {l}'],
    cardNote: ['Kartice, ki jih znaš, se vračajo v vedno daljših razmikih, neznane pa takoj. Napredek se shrani samo v tem brskalniku.', 'Kartičky, které umíš, se vracejo ve stále delších intervalech, ostatní hned. Postup se ukládá jen v tomto prohlížeči.', 'Fiszki, które znasz, wracają w coraz dłuższych odstępach, pozostałe od razu. Postęp zapisuje się tylko w tej przeglądarce.', 'Cards you know come back at growing intervals, the others right away. Progress is stored in this browser only.'],
    exTopic: ['Tema za kvize, poslušanje, govor, tipkanje, pare in spol', 'Téma pro kvízy, poslech, mluvení, psaní, dvojice a rod', 'Temat quizów, słuchania, mówienia, pisania, par i rodzaju', 'Topic for quizzes, listening, speaking, typing, pairs and gender'],
    numbersTitle: ['Števila', 'Čísla', 'Liczby', 'Numbers'],
    verbsTitle: ['Glagoli v sedanjiku', 'Slovesa v přítomném čase', 'Czasowniki w czasie teraźniejszym', 'Verbs in the present tense'],
    falseTitle: ['Lažni prijatelji', 'Zrádná slova', 'Fałszywi przyjaciele', 'False friends'],
    cpTitle: ['Češko-poljski lažni prijatelji', '', '', 'Czech–Polish false friends'],
    cpText: ['Ista beseda, drug pomen v češčini in poljščini.', '', '', 'The same word, a different meaning in Czech and Polish.'],
    nsfw: ['Pokaži tudi vulgarne besede (18+, NSFW). Dobro jih je razumeti, uporabljaj pa jih previdno.', 'Zobrazit i vulgární slova (18+, NSFW). Je dobré jim rozumět, ale používej je opatrně.', 'Pokaż też słowa wulgarne (18+, NSFW). Warto je rozumieć, ale używaj ich ostrożnie.', 'Show vulgar words too (18+, NSFW). Good to understand, but use them with care.'],
    czechWord: ['češko', '', '', 'Czech'],
    polishWord: ['poljsko', '', '', 'Polish'],
    footer: ['Zvočnik uporablja glas brskalnika; če ga ta nima, odpre iskanje na Forvu.', 'Reproduktor používá hlas prohlížeče; pokud chybí, otevře hledání na Forvu.', 'Głośnik używa głosu przeglądarki; jeśli go brak, otwiera wyszukiwanie w Forvo.', 'The speaker uses the browser voice; without one it opens a search on Forvo.'],
    hits: ['Zadetkov: {n}', 'Nalezeno: {n}', 'Znaleziono: {n}', 'Results: {n}'],
    noHits: ['Ni zadetkov. Poskusi s krajšim delom besede.', 'Nic nenalezeno. Zkus kratší část slova.', 'Brak wyników. Spróbuj krótszej części słowa.', 'No results. Try a shorter part of the word.'],
    loadError: ['Besed ni bilo mogoče naložiti. Osveži stran.', 'Slova se nepodařilo načíst. Obnov stránku.', 'Nie udało się wczytać słów. Odśwież stronę.', 'The words could not be loaded. Reload the page.'],
    say: ['Izgovori', 'Vyslov', 'Wymów', 'Pronounce'],
    inRound: ['V tem krogu še: {n}', 'V tomto kole zbývá: {n}', 'W tej rundzie zostało: {n}', 'Left in this round: {n}'],
    learnt: ['Utrjenih: {n} od {m}', 'Upevněno: {n} z {m}', 'Utrwalone: {n} z {m}', 'Learnt: {n} of {m}'],
    roundDone: ['Krog končan', 'Kolo dokončeno', 'Runda skończona', 'Round finished'],
    noCards: ['Za danes ni več kartic', 'Pro dnešek už žádné kartičky', 'Na dziś nie ma więcej fiszek', 'No more cards for today'],
    roundText: ['Predelane kartice se vrnejo čez nekaj dni, neznane prej.', 'Zvládnuté kartičky se vrátí za několik dní, ostatní dřív.', 'Opanowane fiszki wrócą za kilka dni, pozostałe wcześniej.', 'Cards you knew come back in a few days, the others sooner.'],
    noCardsText: ['Izberi drugo temo ali se vrni jutri.', 'Vyber jiné téma nebo se vrať zítra.', 'Wybierz inny temat albo wróć jutro.', 'Choose another topic or come back tomorrow.'],
    nextRound: ['Naslednji krog', 'Další kolo', 'Następna runda', 'Next round'],
    unknown: ['Ne znam (1)', 'Neumím (1)', 'Nie umiem (1)', "Don't know (1)"],
    known: ['Znam (2)', 'Umím (2)', 'Umiem (2)', 'Know it (2)'],
    flip: ['Obrni (preslednica)', 'Otočit (mezerník)', 'Odwróć (spacja)', 'Flip (space)'],
    quizFrom: ['Kviz: razumem', 'Kvíz: rozumím', 'Quiz: rozumiem', 'Quiz: understand'],
    quizFromText: ['Izberi pomen besede.', 'Vyber význam slova.', 'Wybierz znaczenie słowa.', 'Choose the meaning of the word.'],
    quizTo: ['Kviz: prevedem', 'Kvíz: přeložím', 'Quiz: tłumaczę', 'Quiz: translate'],
    quizToText: ['Izberi pravi prevod.', 'Vyber správný překlad.', 'Wybierz właściwe tłumaczenie.', 'Choose the right translation.'],
    listen: ['Poslušanje', 'Poslech', 'Słuchanie', 'Listening'],
    listenText: ['Slišiš besedo in izbereš pomen.', 'Slyšíš slovo a vybereš význam.', 'Słyszysz słowo i wybierasz znaczenie.', 'Hear a word and choose its meaning.'],
    speakTitle: ['Povej na glas', 'Řekni nahlas', 'Powiedz na głos', 'Say it aloud'],
    speakText: ['Vidiš, kaj hočeš povedati. Poveš na glas, nato primerjaš in poslušaš.', 'Vidíš, co chceš říct. Řekneš to nahlas, pak porovnáš a poslechneš.', 'Widzisz, co chcesz powiedzieć. Mówisz na głos, potem porównujesz i słuchasz.', 'See what you want to say, say it aloud, then compare and listen.'],
    speakHint: ['Povej na glas, potem poglej.', 'Řekni to nahlas, pak se podívej.', 'Powiedz to na głos, potem sprawdź.', 'Say it aloud, then check.'],
    reveal: ['Pokaži (preslednica)', 'Ukázat (mezerník)', 'Pokaż (spacja)', 'Show (space)'],
    type: ['Tipkanje', 'Psaní', 'Pisanie', 'Typing'],
    typeText: ['Napiši prevod. Manjkajoče strešice ti pokaže, ne šteje pa jih za napako.', 'Napiš překlad. Chybějící háčky ti ukáže, ale nepočítá je jako chybu.', 'Napisz tłumaczenie. Brak ogonków pokaże, ale nie liczy jako błąd.', 'Write the translation. Missing accents are shown but not counted as mistakes.'],
    pairs: ['Pari', 'Dvojice', 'Pary', 'Pairs'],
    pairsText: ['Poveži besede s prevodi.', 'Spoj slova s překlady.', 'Połącz słowa z tłumaczeniami.', 'Match the words with their translations.'],
    gender: ['Spol samostalnikov', 'Rod podstatných jmen', 'Rodzaj rzeczowników', 'Gender of nouns'],
    genderText: ['Moški, ženski ali srednji spol?', 'Mužský, ženský, nebo střední rod?', 'Męski, żeński czy nijaki?', 'Masculine, feminine or neuter?'],
    m: ['moški', 'mužský', 'męski', 'masculine'], f: ['ženski', 'ženský', 'żeński', 'feminine'], n: ['srednji', 'střední', 'nijaki', 'neuter'],
    gm: ['m. sp.', 'm. r.', 'r. m.', 'm.'], gf: ['ž. sp.', 'ž. r.', 'r. ż.', 'f.'], gn: ['s. sp.', 's. r.', 'r. n.', 'n.'], gp: ['mn.', 'mn. č.', 'l. mn.', 'pl.'],
    verbs: ['Spregatev glagolov', 'Časování sloves', 'Odmiana czasowników', 'Verb forms'],
    verbsText: ['Napiši pravo obliko v sedanjiku.', 'Napiš správný tvar v přítomném čase.', 'Napisz właściwą formę w czasie teraźniejszym.', 'Write the right form in the present tense.'],
    numbersText: ['Vidiš številko, napiši jo z besedo.', 'Vidíš číslo, napiš ho slovem.', 'Widzisz liczbę, zapisz ją słowem.', 'See a number and write it as a word.'],
    falseText: ['Besede, ki so videti domače, pomenijo pa nekaj drugega.', 'Slova, která vypadají povědomě, ale znamenají něco jiného.', 'Słowa, które wyglądają znajomo, ale znaczą coś innego.', 'Words that look alike in both languages but differ in meaning.'],
    noVoice: ['Ta brskalnik nima glasu za ta jezik. Poskusi v Edgeu ali na telefonu.', 'Tento prohlížeč nemá hlas pro tento jazyk. Zkus Edge nebo telefon.', 'Ta przeglądarka nie ma głosu dla tego języka. Spróbuj w Edge lub na telefonie.', 'This browser has no voice for this language. Try Edge or a phone.'],
    back: ['← Vse vadnice', '← Všechna cvičení', '← Wszystkie ćwiczenia', '← All exercises'],
    empty: ['V tej temi za to vadnico ni besed. Izberi drugo temo.', 'V tomto tématu pro toto cvičení nic není. Vyber jiné téma.', 'W tym temacie nie ma słów do tego ćwiczenia. Wybierz inny temat.', 'This topic has no words for this exercise. Choose another topic.'],
    again: ['Poslušaj še enkrat', 'Poslechnout znovu', 'Posłuchaj jeszcze raz', 'Listen again'],
    heard: ['Kaj si slišal/a?', 'Co jsi slyšel/a?', 'Co słychać?', 'What did you hear?'],
    answer: ['Odgovor', 'Odpověď', 'Odpowiedź', 'Answer'],
    insert: ['Vstavi', 'Vložit', 'Wstaw', 'Insert'],
    giveUp: ['Ne vem', 'Nevím', 'Nie wiem', "I don't know"],
    check: ['Preveri', 'Zkontrolovat', 'Sprawdź', 'Check'],
    right: ['Prav!', 'Správně!', 'Dobrze!', 'Correct!'],
    rightMarks: ['Prav, zapiše pa se: {w}', 'Správně, ale píše se: {w}', 'Dobrze, ale pisownia to: {w}', 'Correct, but it is written: {w}'],
    wrong: ['Pravilno: {w}', 'Správně je: {w}', 'Poprawnie: {w}', 'Correct answer: {w}'],
    next: ['Naprej (Enter)', 'Dál (Enter)', 'Dalej (Enter)', 'Next (Enter)'],
    score: ['{n} od {m}', '{n} z {m}', '{n} z {m}', '{n} of {m}'],
    missed: ['Te še ponovi:', 'Tyhle si ještě zopakuj:', 'Te jeszcze powtórz:', 'Review these:'],
    perfect: ['Brez napake!', 'Bez chyby!', 'Bezbłędnie!', 'No mistakes!'],
    repeat: ['Ponovi napake', 'Zopakovat chyby', 'Powtórz błędy', 'Repeat mistakes'],
    newRound: ['Nov krog', 'Nové kolo', 'Nowa runda', 'New round'],
    pick: ['Izberi besedo in njen prevod.', 'Vyber slovo a jeho překlad.', 'Wybierz słowo i jego tłumaczenie.', 'Pick a word and its translation.'],
    pairOk: ['Prav! Še {n}.', 'Správně! Ještě {n}.', 'Dobrze! Jeszcze {n}.', 'Correct! {n} to go.'],
    pairEnd: ['Končano. Napak: {n}', 'Hotovo. Chyb: {n}', 'Koniec. Błędy: {n}', 'Done. Mistakes: {n}'],
    pairNo: ['To ni par. Poskusi znova.', 'To není dvojice. Zkus to znovu.', 'To nie para. Spróbuj ponownie.', 'Not a pair. Try again.'],
    means: ['Kaj pomeni?', 'Co znamená?', 'Co znaczy?', 'What does it mean?'],
    infinitive: ['nedoločnik', 'infinitiv', 'bezokolicznik', 'infinitive'],
    meaning: ['pomen', 'význam', 'znaczenie', 'meaning'],
    cardinal: ['glavni števnik', 'základní číslovka', 'liczebnik główny', 'cardinal'],
    ordinal: ['vrstilni števnik', 'řadová číslovka', 'liczebnik porządkowy', 'ordinal'],
    word: ['beseda', 'slovo', 'słowo', 'word'],
    lookalike: ['podobna slovenska beseda', 'podobné české slovo', 'podobne polskie słowo', 'lookalike'],
    itsMeaning: ['njen prevod', 'jeho překlad', 'jego tłumaczenie', 'its meaning']
  };
  function t(key, values) {
    var s = TEXT[key][UI.indexOf(ui)];
    values = values || {};
    values.X = CZ ? 'Češko' : 'Poljsko';
    values.E = learn === 'sl' ? 'Slovenian–English–' + (CZ ? 'Czech' : 'Polish') : (CZ ? 'Czech' : 'Polish') + '–English–Slovenian';
    values.l = { sl: { cs: 'češko', pl: 'poljsko' }, cs: { sl: 'slovinsky' }, pl: { sl: 'słoweński' }, en: { cs: 'Czech', pl: 'Polish', sl: 'Slovenian' } }[ui][learn];
    return s.replace(/\{(\w+)\}/g, function (all, k) { return k in values ? values[k] : all; });
  }
  /* the word being learnt, its translation and the third language of the current mode */
  function term(w) { return learn === 'sl' ? w.slovenian : w.word; }
  function base(w) { return ui === 'en' ? w.english : learn === 'sl' ? w.word : w.slovenian; }
  function third(w) { return ui !== 'en' ? w.english : learn === 'sl' ? w.word : w.slovenian; }
  function genderOf(w) { return learn === 'sl' ? w.slovenian_gender : w.gender; }
  function noteOf(w) { return ui === 'sl' ? w.note : ui === 'en' ? w.note_en : w.note_local; }
  function topicName(w) { return ui === 'sl' ? w.topic : ui === 'en' ? w.topic_en : w.topic_local; }
  var ROUND = 15;
  var DAY = 86400000;
  var INTERVALS = [0, 1, 2, 4, 8, 16, 32]; /* days until a card in each box is due again */
  var STORE = 'vk-dictionary-' + LANG;
  var data = {};

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') node.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
      else node.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) node.append(c); });
    return node;
  }
  function shuffle(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function parseCsv(text) {
    var rows = [], row = [], cell = '', quoted = false;
    text = text.replace(/^\uFEFF/, '').replace(/\r/g, '');
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (quoted) {
        if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') quoted = false;
        else cell += c;
      } else if (c === '"') quoted = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    var head = rows.shift();
    return rows.filter(function (r) { return r.join('').trim(); }).map(function (r) {
      var o = {};
      head.forEach(function (h, k) { o[h.trim()] = (r[k] || '').trim(); });
      return o;
    });
  }
  function clean(s) {
    return s.toLowerCase().replace(/[.,!?…»«"„“:;]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function plain(s) {
    return clean(s).replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  /* "auto, vůz" and "A. / B." hold alternatives; a sentence with a comma does not */
  function bare(s) { return s.replace(/\s*\([^)]*\)/g, '').trim(); } /* without the bracketed hint */
  function variants(s) {
    s = bare(s);
    var parts = s.split(' / ');
    if (parts.length === 1 && !/[.!?…]/.test(s)) parts = s.split(/,\s*/);
    return parts;
  }
  function first(s) { return variants(s)[0]; }

  /* ---------- pronunciation: browser voice, otherwise Forvo ---------- */
  function voice() {
    if (!window.speechSynthesis) return null;
    return speechSynthesis.getVoices().filter(function (v) { return v.lang.replace('_', '-').toLowerCase().indexOf(learn) === 0; })[0] || null;
  }
  function speak(text) {
    var v = voice(), t = first(text).replace(/…/g, '').trim();
    if (!v) {
      window.open('https://forvo.com/search/' + encodeURIComponent(t) + '/' + learn + '/', '_blank', 'noopener');
      return;
    }
    var u = new SpeechSynthesisUtterance(t);
    u.voice = v; u.lang = LANGS[learn].locale; u.rate = 0.85;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }
  if (window.speechSynthesis) speechSynthesis.getVoices();
  function sayButton(text) {
    var b = el('button', { class: 'say', type: 'button', 'aria-label': t('say') + ': ' + first(text), onclick: function (e) { e.stopPropagation(); speak(text); } });
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4zm12.5 3a4 4 0 0 0-2-3.5v7a4 4 0 0 0 2-3.5zm-2-8v2.1a6.2 6.2 0 0 1 0 11.8V20a8.2 8.2 0 0 0 0-16z"/></svg>';
    return b;
  }

  /* ---------- progress in this browser (Leitner boxes) ---------- */
  var progress = {};
  try { progress = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { progress = {}; }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(progress)); } catch (e) { /* storage unavailable */ } }
  function record(w) { return progress[(learn === 'sl' ? 'sl:' : '') + w.id]; }
  function grade(word, known) {
    var box = known ? Math.min((record(word) ? record(word)[0] : 0) + 1, INTERVALS.length - 1) : 0;
    progress[(learn === 'sl' ? 'sl:' : '') + word.id] = [box, Date.now() + INTERVALS[box] * DAY];
    save();
  }

  /* ---------- tabs ---------- */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('nav a'));
  function openTab() {
    var id = location.hash.slice(1);
    if (!tabs.some(function (t) { return t.hash === '#' + id; })) id = tabs[0].hash.slice(1);
    tabs.forEach(function (t) {
      var on = t.hash === '#' + id;
      if (on) { t.setAttribute('aria-current', 'page'); t.parentNode.scrollLeft = t.offsetLeft - 40; } else t.removeAttribute('aria-current');
      $('tab-' + t.hash.slice(1)).hidden = !on;
    });
    window.scrollTo(0, 0);
    if (id === 'kartice' && data.words) startCards();
  }

  /* ---------- dictionary ---------- */
  function topics() {
    var seen = [];
    data.words.forEach(function (w) { if (!seen.some(function (o) { return o.topic === w.topic; })) seen.push(w); });
    return seen;
  }
  function fillTopics(select) {
    var keep = select.value;
    select.replaceChildren(el('option', { value: '', text: t('all') }));
    topics().forEach(function (w) { select.append(el('option', { value: w.topic, text: topicName(w) })); });
    select.value = keep;
    if (select.selectedIndex < 0) select.value = ''; /* the topic may have been hidden */
  }
  function byTopic(topic) {
    return data.words.filter(function (w) { return !topic || w.topic === topic; });
  }
  function renderDictionary() {
    var q = plain($('search').value), out = $('dictionary'), count = 0;
    out.replaceChildren();
    topics().forEach(function (head) {
      if ($('dict-topic').value && $('dict-topic').value !== head.topic) return;
      var hits = byTopic(head.topic).filter(function (w) { return !q || w.key.indexOf(q) >= 0; });
      if (!hits.length) return;
      count += hits.length;
      out.append(el('h2', { text: topicName(head) }), el('div', { class: 'words' }, hits.map(function (w) {
        return el('div', { class: 'word' }, [
          sayButton(term(w)),
          el('div', {}, [el('b', { lang: learn, text: term(w) }), genderOf(w) ? el('span', { class: 'tag', text: t('g' + genderOf(w)) }) : null, noteOf(w) ? el('small', { text: noteOf(w) }) : null]),
          el('div', { class: 'sl' }, [base(w), el('small', { lang: ui !== 'en' ? 'en' : learn === 'sl' ? LANG : 'sl', text: third(w) })])
        ]);
      })));
    });
    $('dict-count').textContent = count ? t('hits', { n: count }) : t('noHits');
  }

  /* ---------- flashcards ---------- */
  var cards = [], card = null, flipped = false, seen = 0;
  function startCards() {
    var now = Date.now(), pool = byTopic($('card-topic').value);
    var due = pool.filter(function (w) { return record(w) && record(w)[1] <= now; });
    var fresh = pool.filter(function (w) { return !record(w); });
    /* due cards first, then new ones in dictionary order so that basics come early */
    cards = shuffle(due).slice(0, 20);
    cards = cards.concat(shuffle(fresh.slice(0, 20 - cards.length)));
    seen = 0;
    nextCard();
  }
  function nextCard() { card = cards.shift() || null; flipped = false; renderCard(); }
  function answerCard(known) {
    if (!card || !flipped) return;
    grade(card, known);
    if (known) seen++; else cards.splice(Math.min(3, cards.length), 0, card);
    nextCard();
  }
  function flip() {
    if (!card || flipped) return;
    flipped = true;
    renderCard();
  }
  function renderCard() {
    var stage = $('cards'), pool = byTopic($('card-topic').value);
    var known = pool.filter(function (w) { return record(w) && record(w)[0] >= 3; }).length;
    stage.replaceChildren(el('div', { class: 'bar' }, [
      el('span', { text: t('inRound', { n: cards.length + (card ? 1 : 0) }) }),
      el('span', { text: t('learnt', { n: known, m: pool.length }) })
    ]));
    if (!card) {
      stage.append(el('div', { class: 'panel flash' }, [
        el('div', { class: 'big', text: seen ? t('roundDone') : t('noCards') }),
        el('p', { class: 'muted', text: seen ? t('roundText') : t('noCardsText') }),
        el('button', { class: 'main', type: 'button', text: t('nextRound'), onclick: startCards })
      ]));
      return;
    }
    var forward = $('card-dir').value === 'from';
    var foreign = el('span', { lang: learn, text: term(card) });
    var face = el('div', { class: 'big' }, [forward ? foreign : base(card)]);
    var box = el('div', { class: 'panel flash' }, [face]);
    if (forward) box.append(sayButton(term(card)));
    if (flipped) {
      box.append(el('div', { class: 'back big' }, [forward ? base(card) : foreign, genderOf(card) ? el('span', { class: 'tag', text: t('g' + genderOf(card)) }) : null]));
      if (!forward) box.append(sayButton(term(card)));
      box.append(el('div', { class: 'muted', text: third(card) + (noteOf(card) ? ' · ' + noteOf(card) : '') }));
    }
    stage.append(box, el('div', { class: 'row' }, flipped ? [
      el('button', { type: 'button', text: t('unknown'), onclick: function () { answerCard(false); } }),
      el('button', { class: 'main', type: 'button', text: t('known'), onclick: function () { answerCard(true); } })
    ] : [el('button', { class: 'main', type: 'button', text: t('flip'), onclick: flip })]));
  }

  /* ---------- exercises ---------- */
  /* title and text are keys of TEXT */
  var MODES = [
    { id: 'quizFrom', make: function (w) { return choice(w, term, base); } },
    { id: 'quizTo', make: function (w) { return choice(w, base, term); } },
    { id: 'listen', voice: true, make: function (w) { var q = choice(w, term, base); q.prompt = ''; q.listen = first(term(w)); return q; } },
    { id: 'speak', title: 'speakTitle', filter: function (w) { return w.phrase; }, make: function (w) { return { self: true, prompt: base(w), hint: t('speakHint'), show: term(w), note: noteOf(w), say: term(w), word: w }; } },
    { id: 'type', make: function (w) {
      /* every word with the same translation is accepted */
      var answers = [];
      data.words.forEach(function (o) { if (base(o) === base(w)) answers = answers.concat(variants(term(o))); });
      return { prompt: base(w), hint: ui === 'en' ? '' : third(w), answers: answers, show: term(w), say: term(w), word: w };
    } },
    { id: 'pairs' },
    { id: 'gender', filter: function (w) { return /^[mfn]$/.test(genderOf(w)); }, make: function (w) {
      return { prompt: first(term(w)), foreign: true, hint: base(w), options: [t('m'), t('f'), t('n')], answer: t(genderOf(w)), say: term(w) };
    } },
    { id: 'verbs' },
    { id: 'numbers', title: 'numbersTitle' },
    { id: 'false', title: 'falseTitle' },
    { id: 'cp', title: 'cpTitle', foreignOnly: true }
  ];
  function title(m) { return t(m.title || m.id); }
  function choice(w, ask, reply) {
    /* wrong options come from the same topic when it is large enough */
    var same = function (o) { return o.phrase === w.phrase; };
    var pool = byTopic(w.topic).filter(same);
    if (pool.length < 6) pool = data.words.filter(same);
    var options = [reply(w)];
    shuffle(pool).forEach(function (o) {
      if (options.length < 4 && options.indexOf(reply(o)) < 0 && bare(ask(o)) !== bare(ask(w))) options.push(reply(o));
    });
    return { prompt: ask(w), foreign: ask === term, foreignOptions: reply === term, options: shuffle(options), answer: reply(w), say: term(w), word: w };
  }
  /* rows of the verb, number and false-friend files in the current mode */
  function verbRows() {
    var own = learn === 'sl';
    return (own ? data.slVerbs : data.verbs).map(function (v) {
      return {
        infinitive: v.infinitive,
        meaning: ui === 'en' ? v.english : own ? v[CZ ? 'czech' : 'polish'] : v.slovenian,
        forms: LANGS[learn].pronouns.map(function (p, i) { return v['form' + (i + 1)]; })
      };
    });
  }
  function numberRows() {
    return data.numbers.map(function (n) {
      return learn === 'sl' ? { number: n.number, cardinal: n.slovenian, ordinal: n.slovenian_ordinal, other: n.cardinal }
        : { number: n.number, cardinal: n.cardinal, ordinal: n.ordinal, other: n.slovenian };
    });
  }
  function falseRows() {
    /* word = the word learnt, look = its lookalike in the learner's (or the other Slavic) language */
    return data.false.map(function (f) {
      var en = ui === 'en';
      return learn === 'sl' ? { word: bare(f.slovenian), meaning: en ? f.slovenian_en : f.translation, look: f.word, lookMeaning: en ? f.meaning_en : bare(f.meaning) }
        : { word: f.word, meaning: en ? f.meaning_en : f.meaning, look: f.slovenian, lookMeaning: en ? f.slovenian_en : f.translation };
    });
  }
  function pairRows() {
    var en = ui === 'en' ? '_en' : '_sl', own = CZ ? 'czech' : 'polish', other = CZ ? 'polish' : 'czech';
    return data.pairs.map(function (f) { return { word: f[own], meaning: f[own + en], look: f[other], lookMeaning: f[other + en] }; });
  }
  function questions(mode) {
    if (mode.id === 'verbs') {
      var all = [];
      verbRows().forEach(function (v) {
        LANGS[learn].pronouns.forEach(function (p, i) {
          all.push({ prompt: p + ' … (' + v.infinitive + ')', foreign: true, hint: v.meaning, answers: v.forms[i].split('/'), show: v.forms[i].replace('/', ' / '), say: v.forms[i].split('/')[0] });
        });
      });
      return shuffle(all).slice(0, ROUND);
    }
    if (mode.id === 'numbers') {
      return shuffle(numberRows()).slice(0, ROUND).map(function (n) {
        return { prompt: n.number, hint: '', answers: n.cardinal.split(' / '), show: n.cardinal, say: n.cardinal.split(' / ')[0] };
      });
    }
    if (mode.id === 'false' || mode.id === 'cp') {
      var cp = mode.id === 'cp', rows = cp ? pairRows() : falseRows();
      return shuffle(rows).slice(0, ROUND).map(function (f) {
        /* the tempting wrong answer: the lookalike itself, or its meaning in English */
        var options = [f.meaning, cp || ui === 'en' ? f.lookMeaning : f.look];
        shuffle(rows).forEach(function (o) { if (options.length < 4 && options.indexOf(o.meaning) < 0) options.push(o.meaning); });
        return { prompt: f.word, foreign: true, hint: t('means'), options: shuffle(options), answer: f.meaning, say: f.word, after: '(' + (cp ? (CZ ? 'pl' : 'cs') : learn === 'sl' ? LANG : 'sl').toUpperCase() + ') »' + f.look + '« = »' + f.lookMeaning + '«' };
      });
    }
    return shuffle(byTopic($('ex-topic').value).filter(mode.filter || function () { return true; })).slice(0, ROUND).map(mode.make);
  }

  var run = null, timer = 0;
  function menu() {
    clearTimeout(timer);
    run = null;
    $('ex-stage').hidden = true;
    $('ex-menu').hidden = false;
    var list = $('modes');
    list.replaceChildren();
    MODES.forEach(function (m) {
      if (m.foreignOnly && learn === 'sl') return;
      var off = m.voice && !voice();
      var b = el('button', { type: 'button', onclick: function () { start(m); } }, [
        el('strong', { text: title(m) }),
        el('span', { text: off ? t('noVoice') : t(m.id + 'Text') })
      ]);
      b.disabled = !!off;
      list.append(b);
    });
  }
  function start(mode, again) {
    clearTimeout(timer);
    $('ex-menu').hidden = true;
    $('ex-stage').hidden = false;
    if (mode.id === 'pairs') { run = null; pairs(mode); return; }
    run = { mode: mode, list: again || questions(mode), index: 0, right: 0, missed: [], done: false };
    question();
  }
  function stageBar(mode, status) {
    return el('div', { class: 'bar' }, [
      el('button', { type: 'button', text: t('back'), onclick: menu }),
      el('span', { text: title(mode) }), el('span', { text: status })
    ]);
  }
  function question() {
    var stage = $('ex-stage');
    if (!run.list.length) {
      stage.replaceChildren(stageBar(run.mode, ''), el('div', { class: 'panel' }, [el('p', { text: t('empty') })]));
      return;
    }
    if (run.index >= run.list.length) { results(); return; }
    var q = run.list[run.index];
    run.done = false;
    var box = el('div', { class: 'panel' });
    if (q.listen) {
      box.append(el('div', { class: 'row' }, [el('button', { class: 'main', type: 'button', text: t('again'), onclick: function () { speak(q.listen); } })]), el('p', { class: 'hint', text: t('heard') }));
      speak(q.listen);
    } else {
      box.append(el('div', q.foreign ? { class: 'prompt', lang: learn, text: q.prompt } : { class: 'prompt', text: q.prompt }), el('p', { class: 'hint', text: q.hint || '' }));
    }
    stage.replaceChildren(stageBar(run.mode, (run.index + 1) + ' / ' + run.list.length), box);
    if (q.self) {
      box.append(el('div', { class: 'row' }, [el('button', { class: 'main', type: 'button', 'data-reveal': '1', text: t('reveal'), onclick: function () { reveal(q, box); } })]));
      box.querySelector('[data-reveal]').focus({ preventScroll: true });
    } else if (q.options) {
      var grid = el('div', { class: 'options' }, q.options.map(function (o, i) {
        var attrs = { type: 'button', text: o, 'data-key': i + 1, onclick: function (e) { answer(q, o === q.answer, e.currentTarget); } };
        if (q.foreignOptions) attrs.lang = learn;
        return el('button', attrs);
      }));
      box.append(grid);
    } else {
      var input = el('input', { type: 'text', id: 'answer', lang: learn, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': t('answer') });
      var form = el('form', { class: 'typing', onsubmit: function (e) {
        e.preventDefault();
        if (run.done || !input.value.trim()) return;
        var exact = q.answers.some(function (a) { return clean(a) === clean(input.value); });
        var loose = q.answers.some(function (a) { return plain(a) === plain(input.value); });
        q.marks = loose && !exact;
        input.readOnly = true;
        input.classList.add(loose ? 'good' : 'wrong');
        answer(q, loose, null);
      } }, [
        input,
        el('div', { class: 'keys' }, LANGS[learn].keys.split('').map(function (k) {
          return el('button', { type: 'button', text: k, 'aria-label': t('insert') + ' ' + k, onclick: function () {
            if (run.done) return;
            input.setRangeText(k, input.selectionStart, input.selectionEnd, 'end');
            input.focus();
          } });
        })),
        el('div', { class: 'row' }, [
          el('button', { type: 'button', text: t('giveUp'), onclick: function () { if (!run.done) { input.readOnly = true; answer(q, false, null); } } }),
          el('button', { class: 'main', type: 'submit', text: t('check') })
        ])
      ]);
      box.append(form);
      input.focus();
    }
  }
  function reveal(q, box) {
    if (box.querySelector('.back')) return;
    box.querySelector('.row').remove();
    box.querySelector('.hint').remove();
    box.append(el('div', { class: 'back prompt', lang: learn, text: q.show }), el('p', { class: 'hint', text: q.note || '' }),
      el('div', { class: 'row' }, [sayButton(q.say)]),
      el('div', { class: 'row' }, [
        el('button', { type: 'button', 'data-key': 1, text: t('unknown'), onclick: function () { judge(q, false); } }),
        el('button', { class: 'main', type: 'button', 'data-key': 2, text: t('known'), onclick: function () { judge(q, true); } })
      ]));
    if (voice()) speak(q.say);
  }
  function judge(q, known) {
    if (known) run.right++; else run.missed.push(q);
    run.done = true;
    advance();
  }
  function answer(q, right, button) {
    if (run.done) return;
    run.done = true;
    if (right) run.right++; else run.missed.push(q);
    if (q.word && record(q.word) && !right) grade(q.word, false);
    var box = $('ex-stage').querySelector('.panel');
    box.querySelectorAll('.options button').forEach(function (b) {
      b.disabled = true;
      if (b.textContent === q.answer) b.classList.add('good');
    });
    if (button && !right) button.classList.add('wrong');
    var form = box.querySelector('.typing .row');
    if (form) form.hidden = true;
    var solution = q.answer || q.show, text;
    if (right) text = q.marks ? t('rightMarks', { w: solution }) : t('right');
    else text = t('wrong', { w: solution });
    if (q.listen) text += ' (' + q.listen + ')';
    if (q.after) text += (/[.!]$/.test(text) ? ' ' : '. ') + q.after;
    box.append(el('div', { class: 'feedback ' + (right ? 'good' : 'wrong'), role: 'status', text: text }));
    var next = el('button', { class: 'main', type: 'button', text: t('next'), onclick: advance });
    var tools = el('div', { class: 'row' }, [next]);
    tools.prepend(sayButton(q.say));
    box.append(tools);
    next.focus({ preventScroll: true });
    if (right && !q.marks && !q.after) timer = setTimeout(advance, 1100);
  }
  function advance() {
    clearTimeout(timer);
    if (!run || !run.done) return;
    run.index++;
    question();
  }
  function results() {
    var r = run;
    var box = el('div', { class: 'panel' }, [
      el('div', { class: 'prompt', text: t('score', { n: r.right, m: r.list.length }) }),
      el('p', { class: 'hint', text: r.missed.length ? t('missed') : t('perfect') })
    ]);
    if (r.missed.length) {
      box.append(el('div', { class: 'scroll' }, [el('table', {}, r.missed.map(function (q) {
        return el('tr', {}, [el('td', { text: q.listen || q.prompt }), el('td', {}, [el('b', { text: q.answer || q.show })])]);
      }))]));
    }
    box.append(el('div', { class: 'row' }, [
      r.missed.length ? el('button', { type: 'button', text: t('repeat'), onclick: function () { start(r.mode, shuffle(r.missed)); } }) : null,
      el('button', { class: 'main', type: 'button', text: t('newRound'), onclick: function () { start(r.mode); } })
    ]));
    run = null;
    $('ex-stage').replaceChildren(stageBar(r.mode, ''), box);
  }
  function pairs(mode) {
    var chosen = [], usedA = {}, usedB = {};
    shuffle(byTopic($('ex-topic').value)).forEach(function (w) {
      if (chosen.length < 6 && !w.phrase && !usedA[term(w)] && !usedB[base(w)]) { chosen.push(w); usedA[term(w)] = usedB[base(w)] = 1; }
    });
    if (chosen.length < 3) shuffle(byTopic($('ex-topic').value)).slice(0, 5).forEach(function (w) { if (chosen.indexOf(w) < 0) chosen.push(w); });
    var picked = null, left = chosen.length, misses = 0;
    var status = el('p', { class: 'hint', role: 'status', text: t('pick') });
    var box = el('div', { class: 'panel' }, [status]);
    function tile(w, side) {
      var attrs = { type: 'button', text: side ? base(w) : term(w), onclick: function (e) {
        var b = e.currentTarget;
        if (!side) { if (voice()) speak(term(w)); }
        if (!picked || picked.side === side) {
          if (picked) picked.b.classList.remove('picked');
          picked = { b: b, w: w, side: side };
          b.classList.add('picked');
          return;
        }
        var other = picked; picked = null;
        other.b.classList.remove('picked');
        if (other.w === w) {
          [b, other.b].forEach(function (x) { x.classList.add('good'); x.disabled = true; });
          left--;
          status.textContent = left ? t('pairOk', { n: left }) : t('pairEnd', { n: misses });
          if (!left) box.append(el('div', { class: 'row' }, [el('button', { class: 'main', type: 'button', text: t('newRound'), onclick: function () { pairs(mode); } })]));
        } else {
          misses++;
          status.textContent = t('pairNo');
          [b, other.b].forEach(function (x) { x.classList.add('wrong'); setTimeout(function () { x.classList.remove('wrong'); }, 600); });
        }
      } };
      if (!side) attrs.lang = learn;
      return el('button', attrs);
    }
    var a = shuffle(chosen), b = shuffle(chosen), grid = el('div', { class: 'pairs' });
    a.forEach(function (w, i) { grid.append(tile(w, 0), tile(b[i], 1)); });
    box.append(grid);
    $('ex-stage').replaceChildren(stageBar(mode, ''), box);
  }

  /* ---------- tables built from the CSV files ---------- */
  function table(id, head, rows) {
    $(id).replaceChildren(el('table', {}, [
      el('thead', {}, [el('tr', {}, head.map(function (h) { return el('th', { text: h }); }))]),
      el('tbody', {}, rows.map(function (r) { return el('tr', {}, r.map(function (c) { return el('td', { text: c }); })); }))
    ]));
  }

  /* ---------- keyboard ---------- */
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT') return;
    if (!$('tab-kartice').hidden) {
      if (e.key === ' ' && tag !== 'BUTTON' && card) { e.preventDefault(); flip(); }
      if (e.key === '1') answerCard(false);
      if (e.key === '2') answerCard(true);
    } else if (!$('tab-vadnice').hidden && run && !run.done && (e.key === ' ' && tag !== 'BUTTON' || /^[1-4]$/.test(e.key))) {
      var b = $('ex-stage').querySelector(e.key === ' ' ? '[data-reveal]' : '[data-key="' + e.key + '"]');
      if (b) { e.preventDefault(); b.click(); }
    }
  });

  /* ---------- start ---------- */
  function load(name) {
    return fetch(name + '.csv', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error(name + ': ' + r.status);
      return r.text();
    }).then(parseCsv);
  }
  /* ---------- interface language ---------- */
  function setMode(value) {
    mode = MODE_LIST.indexOf(value) >= 0 ? value : 'en';
    ui = mode === 'en-sl' ? 'en' : mode;
    learn = mode === 'sl' || mode === 'en' ? LANG : 'sl';
    document.documentElement.lang = ui;
    $('mode').value = mode;
    document.querySelectorAll('[data-t]').forEach(function (n) {
      if (n.dataset.t !== 'lead') n.textContent = t(n.dataset.t);
      else if (data.words) n.textContent = t('lead', { n: data.words.length });
    });
    document.querySelectorAll('[data-show]').forEach(function (n) { n.hidden = n.dataset.show.split(' ').indexOf(mode) < 0; });
    $('search').placeholder = t('searchHint');
    $('search').setAttribute('aria-label', t('searchHint'));
    $('dict-topic').setAttribute('aria-label', t('topic'));
    document.title = t('title').replace(/\u2060/g, '') + ' | Vid Kuralt';
    if (data.words) renderAll();
  }
  function renderAll() {
    ['dict-topic', 'card-topic', 'ex-topic'].forEach(function (id) { fillTopics($(id)); });
    renderDictionary();
    table('verbs', [t('infinitive'), t('meaning')].concat(LANGS[learn].pronouns), verbRows().map(function (v) {
      return [v.infinitive, v.meaning].concat(v.forms.map(function (f) { return f.replace('/', ' / '); }));
    }));
    table('numbers', ['', t('cardinal'), t('ordinal'), { cs: 'slovensko', pl: 'slovensko', sl: CZ ? 'česky' : 'po polsku' }[learn]], numberRows().map(function (n) {
      return [n.number, n.cardinal, n.ordinal, n.other];
    }));
    table('false-friends', [t('word'), t('meaning'), t('lookalike'), t('itsMeaning')], falseRows().map(function (f) {
      return [f.word, f.meaning, f.look, f.lookMeaning];
    }));
    if (learn !== 'sl') table('cp-friends', [t('czechWord'), t('meaning'), t('polishWord'), t('meaning')], data.pairs.map(function (f) {
      var en = ui === 'en' ? '_en' : '_sl';
      return [f.czech, f['czech' + en], f.polish, f['polish' + en]];
    }));
    menu();
    startCards();
  }
  /* vulgar entries (nsfw = 1 in the CSV files) stay out of everything until the reader asks for them */
  function setNsfw(on) {
    var keep = function (r) { return on || !r.nsfw; };
    $('nsfw').checked = on;
    data.words = data.allWords.filter(keep);
    data.pairs = data.allPairs.filter(keep);
    setMode(mode);
  }
  function firstMode() {
    var asked = new URLSearchParams(location.search).get('ui'), stored = null;
    try { stored = localStorage.getItem('vk-dictionary-mode-' + LANG); } catch (e) { /* storage unavailable */ }
    if (MODE_LIST.indexOf(asked) >= 0) return asked;
    if (MODE_LIST.indexOf(stored) >= 0) return stored;
    var own = (navigator.language || 'sl').slice(0, 2).toLowerCase();
    return own === 'sl' || own === LANG ? own : 'en';
  }

  $('mode').addEventListener('change', function () {
    setMode($('mode').value);
    try { localStorage.setItem('vk-dictionary-mode-' + LANG, mode); } catch (e) { /* storage unavailable */ }
  });
  window.addEventListener('hashchange', openTab);
  setMode(firstMode());
  openTab();
  Promise.all(['words', 'verbs', 'numbers', 'false_friends', '../shared/slovenian_verbs', '../shared/czech_polish_false_friends'].map(load)).then(function (d) {
    data = { words: d[0], allWords: d[0], pairs: d[5], allPairs: d[5], verbs: d[1], numbers: d[2], false: d[3], slVerbs: d[4] };
    data.words.forEach(function (w) {
      w.id = w.word + '|' + w.slovenian;
      w.key = plain(w.word + ' ' + w.slovenian + ' ' + w.english);
      w.phrase = /[.!?…]/.test(w.word);
    });
    var vulgar = false;
    try { vulgar = localStorage.getItem('vk-dictionary-nsfw') === '1'; } catch (e) { /* storage unavailable */ }
    setNsfw(vulgar);
    $('nsfw').addEventListener('change', function () {
      setNsfw($('nsfw').checked);
      try { localStorage.setItem('vk-dictionary-nsfw', $('nsfw').checked ? '1' : '0'); } catch (e) { /* storage unavailable */ }
    });
    $('search').addEventListener('input', renderDictionary);
    $('dict-topic').addEventListener('change', renderDictionary);
    $('card-topic').addEventListener('change', startCards);
    $('card-dir').addEventListener('change', renderCard);
    if (window.speechSynthesis && speechSynthesis.addEventListener) speechSynthesis.addEventListener('voiceschanged', function () { if (!run && !$('ex-menu').hidden) menu(); });
  }).catch(function (e) {
    console.error(e);
    $('dict-count').textContent = t('loadError') + (location.protocol === 'file:' ? ' (file://)' : '');
  });
})();
