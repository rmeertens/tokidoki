// Reading quiz on the Words by Kanji page (words-by-kanji.html): a sentence
// with one word underlined in kanji — pick how it's read, in hiragana, out
// of four. Ten at a time.
//
// The questions are the kanji-reading questions of the JLPT Questions page
// (vocab-kanji-data.js, built by scripts/build_vocab_kanji.mjs): Tokidoki's
// own example sentences, N5 to N3, the wrong readings sound-alikes (こ / ご,
// こ / こう, small っ, another reading of the kanji: `r`) or, where the word
// has none, the readings of other words in the same form (`v`). The data
// file is big, so it's loaded only once the page is up.
//
// Two ways in: "Reading quiz" under the level toggles quizzes the words
// with a kanji shown in the grid (the levels ticked and the search), none
// harder than the hardest level ticked; a kanji's word list has its own
// "Quiz words with 水" button. Neither touches app.js: they follow the grid
// and the word list as app.js renders them (MutationObserver).
//
// The pure parts (questions, index, pools, rounds) are exported for
// test_words_by_kanji_quiz.js.
(function (global) {
  'use strict';

  const ROUND = 10;
  const LEVELS = ['N5', 'N4', 'N3'];
  const KANJI_LEVELS = ['n5', 'n4', 'n3', 'n2', 'n1'];
  const DATA_SRC = 'vocab-kanji-data.js?v=2';
  const SETTINGS_KEY = 'tokidoki_wbk_quiz';
  const KANJI_RE = /[一-鿿㐀-䶿]/g;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // "{駅|えき}で" → <ruby>駅<rt>えき</rt></ruby>で
  const rubyHtml = markup => String(markup || '').split(/(\{[^|}]+\|[^}]+\})/).map(part => {
    const m = /^\{([^|}]+)\|([^}]+)\}$/.exec(part);
    return m ? `<ruby>${esc(m[1])}<rt>${esc(m[2])}</rt></ruby>` : esc(part);
  }).join('');
  const plain = markup => String(markup || '').replace(/\{([^|}]+)\|[^}]+\}/g, '$1');
  // The reading of a target as written: "{出|だ}して" → だして.
  const kanaOf = markup => String(markup || '').replace(/\{[^|}]+\|([^}]+)\}/g, '$1');

  const shortMeaning = m => String(m || '').split(/;\s*/)[0];

  // The distinct kanji of a word, in order.
  const kanjiOf = word => [...new Set(String(word || '').match(KANJI_RE) || [])];

  function shuffle(list, rand = Math.random) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  // Every word with a reading question, N5 first: { key, level, w, k, m,
  // en, b, t, a, kanji, choices (the answer first), glosses (what each
  // choice is, for other-word choices) }.
  function questionsFrom(data) {
    const out = [];
    const seen = new Set();
    for (const level of LEVELS) {
      for (const q of (data || {})[level] || []) {
        const key = `${q.w}|${q.k}`;
        if (seen.has(key)) continue;
        let choices = null;
        let glosses = null;
        if (q.r && q.r.length === 4) {
          choices = q.r;
        } else if (q.v && q.v.length === 4) {
          choices = q.v.map(c => c[0]);
          glosses = q.v.map(c => `${c[1]} — ${shortMeaning(c[3])}`);
        }
        // Only questions whose answer is the underlined word's reading (in
        // the sentence's form: 出して → だして), with four different choices.
        if (!choices || choices[0] !== kanaOf(q.t) || new Set(choices).size !== 4 || !kanjiOf(q.t).length) continue;
        // Hiragana only (ジェット機 would give itself away).
        if (!choices.every(c => /^[ぁ-ゖー]+$/.test(c))) continue;
        seen.add(key);
        out.push({ key, level, w: q.w, k: q.k, m: q.m, en: q.en, b: q.b, t: q.t, a: q.a, kanji: kanjiOf(q.w), choices, glosses });
      }
    }
    return out;
  }

  // { [kanji]: [question index] }
  function indexByKanji(questions) {
    const index = {};
    questions.forEach((q, i) => q.kanji.forEach(ch => (index[ch] || (index[ch] = [])).push(i)));
    return index;
  }

  // { [kanji]: 'n5' … 'n1' } from the kanji quiz's lists.
  function kanjiLevels(quizData) {
    const out = {};
    for (const level of KANJI_LEVELS.slice().reverse()) {
      for (const k of (quizData || {})[level] || []) out[k.kanji] = level;
    }
    return out;
  }

  // The questions for the kanji shown in the grid: each word has at least
  // one of them, and every kanji in it is at the hardest level ticked or
  // easier (a kanji in no list counts as N1).
  function poolFor(questions, shown, levels, kanjiLevel) {
    const hardest = Math.max(-1, ...levels.map(l => KANJI_LEVELS.indexOf(l)));
    const shownSet = new Set(shown);
    const out = [];
    questions.forEach((q, i) => {
      if (!q.kanji.some(ch => shownSet.has(ch))) return;
      if (q.kanji.every(ch => KANJI_LEVELS.indexOf(kanjiLevel[ch] || 'n1') <= hardest)) out.push(i);
    });
    return out;
  }

  // A round: up to ten of the pool, the ones not yet asked first, each with
  // its choices shuffled ([indexes into choices]; 0 is the answer).
  function makeRound(pool, asked = new Set(), rand = Math.random) {
    const fresh = shuffle(pool.filter(i => !asked.has(i)), rand);
    const again = shuffle(pool.filter(i => asked.has(i)), rand);
    return [...fresh, ...again].slice(0, ROUND).map(i => ({ i, order: shuffle([0, 1, 2, 3], rand), pick: null }));
  }

  const score = round => round.filter(q => q.pick === 0).length;

  const api = { rubyHtml, plain, kanaOf, kanjiOf, questionsFrom, indexByKanji, kanjiLevels, poolFor, makeRound, score, ROUND };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.WordsByKanjiQuiz = api;
  if (typeof document === 'undefined') return;

  // ─── State ─────────────────────────────────────────────────────────────────

  const $ = id => document.getElementById(id);
  function load(key, fallback) {
    try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback : v; } catch { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
  }

  const settings = Object.assign({ furigana: true }, load(SETTINGS_KEY, {}));
  let QUESTIONS = null;
  let INDEX = null;
  let LEVEL_OF = null;
  let dataPromise = null;
  // Asked this visit, so the next round brings new words first.
  const asked = new Set();
  // quiz: { title, pool, round, at }
  let quiz = null;

  function ensureData() {
    if (QUESTIONS) return Promise.resolve();
    if (!dataPromise) {
      dataPromise = new Promise((resolve, reject) => {
        if (global.VOCAB_KANJI) { resolve(); return; }
        const s = document.createElement('script');
        s.src = DATA_SRC;
        s.onload = resolve;
        s.onerror = () => { dataPromise = null; reject(new Error('Could not load the questions')); };
        document.head.appendChild(s);
      }).then(() => {
        QUESTIONS = questionsFrom(global.VOCAB_KANJI);
        INDEX = indexByKanji(QUESTIONS);
        LEVEL_OF = kanjiLevels(global.KANJI_QUIZ_DATA);
      });
    }
    return dataPromise;
  }

  // ─── The start box and the word list's button ────────────────────────────

  const shownKanji = () => [...document.querySelectorAll('#wbk-grid .wbk-kanji-card')].map(c => c.dataset.kanji);
  const tickedLevels = () => KANJI_LEVELS.filter(l => { const el = $(`wbk-toggle-${l}`); return el && el.checked; });

  function pagePool() {
    return QUESTIONS ? poolFor(QUESTIONS, shownKanji(), tickedLevels(), LEVEL_OF) : [];
  }

  function updateStartBox() {
    const btn = $('btn-wbk-quiz');
    const note = $('wbk-quiz-count');
    if (!btn || !note) return;
    if (!QUESTIONS) {
      btn.disabled = true;
      note.textContent = 'Loading the questions…';
      return;
    }
    const n = pagePool().length;
    btn.disabled = n === 0;
    note.textContent = n
      ? `${n} word${n === 1 ? '' : 's'} with the kanji shown, ${Math.min(ROUND, n)} at a time.`
      : 'No quiz words for the kanji shown — tick another level or clear the search.';
  }

  function overlayKanji() {
    const glyph = document.querySelector('#wbk-overlay-kanji-info .wbk-kanji-info-glyph');
    return glyph ? glyph.textContent.trim() : '';
  }

  function updateOverlayButton() {
    const box = $('wbk-overlay-quiz');
    if (!box) return;
    const kanji = overlayKanji();
    if (!kanji) { box.innerHTML = ''; return; }
    if (!QUESTIONS) {
      box.innerHTML = '';
      ensureData().then(() => { if (overlayKanji() === kanji) updateOverlayButton(); }).catch(() => {});
      return;
    }
    const n = (INDEX[kanji] || []).length;
    box.innerHTML = n
      ? `<button type="button" class="btn-primary wbk-quiz-kanji-btn" data-quiz-kanji="${esc(kanji)}">Quiz the reading of ${n} word${n === 1 ? '' : 's'} with <span lang="ja">${esc(kanji)}</span></button>`
      : '';
  }

  // ─── The quiz ──────────────────────────────────────────────────────────────

  function show(screen) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === screen));
    window.scrollTo(0, 0);
  }

  function start(title, pool) {
    if (!pool.length) return;
    quiz = { title, pool, round: makeRound(pool, asked), at: 0 };
    $('wbk-quiz-title').innerHTML = title;
    applySettings();
    show('screen-wbk-quiz');
    render();
  }

  function startPage() {
    const levels = tickedLevels().map(l => l.toUpperCase());
    const search = ($('wbk-search') && $('wbk-search').value.trim()) || '';
    const title = `Reading quiz <span class="vq-title-ja" lang="ja">読み方</span> <span class="wbk-quiz-scope">${esc(levels.join(' · '))}${search ? ` · “${esc(search)}”` : ''}</span>`;
    start(title, pagePool());
  }

  function startKanji(kanji) {
    const overlay = $('wbk-overlay');
    if (overlay) overlay.classList.add('hidden');
    start(`Reading quiz: words with <span lang="ja" class="wbk-quiz-kanji">${esc(kanji)}</span>`, (INDEX[kanji] || []).slice());
  }

  function retryMissed() {
    const missed = quiz.round.filter(q => q.pick !== 0).map(q => q.i);
    if (!missed.length) return;
    quiz.round = shuffle(missed).map(i => ({ i, order: shuffle([0, 1, 2, 3]), pick: null }));
    quiz.at = 0;
    render();
  }

  function nextRound() {
    quiz.round = makeRound(quiz.pool, asked);
    quiz.at = 0;
    render();
  }

  function applySettings() {
    document.body.classList.toggle('wbk-quiz-no-furigana', !settings.furigana);
    const box = $('wbk-quiz-opt-furigana');
    if (box) box.checked = settings.furigana;
  }

  // Word flashcards: the same deck as the rest of the site
  // (tokidoki_story_words), with the quiz's sentence.
  const DECK_KEY = 'tokidoki_story_words';
  const SRS_KEY = 'tokidoki_srs';
  const deck = () => load(DECK_KEY, {});
  const deckMarkup = markup => String(markup).replace(/\{([^|}]+)\|([^}]+)\}/g, '$1[$2]');

  function toggleWord(question) {
    const words = deck();
    const key = question.w;
    if (words[key]) {
      delete words[key];
      const srs = load(SRS_KEY, {});
      delete srs['story_word:' + key];
      delete srs['story_word:' + key + ':recall'];
      save(SRS_KEY, srs);
    } else {
      words[key] = {
        vocab: question.level.toLowerCase(), kana: question.k, meaning: shortMeaning(question.m), added: Date.now(), level: question.level,
        jp: deckMarkup(question.b + question.t + question.a), en: question.en, title: 'Words by Kanji (reading quiz)',
      };
    }
    save(DECK_KEY, words);
  }

  function wordButtonHtml(question) {
    const saved = !!deck()[question.w];
    return `<button type="button" class="kanji-card-btn kanji-card-btn-label${saved ? ' saved' : ''} vq-word-btn" data-word-card="1"` +
      ` aria-pressed="${saved}" title="${saved ? `${esc(question.w)} is in your word flashcards — click to remove` : `Add ${esc(question.w)} to your word flashcards`}">${saved ? '✓ Word card' : '＋ Word card'}</button>`;
  }

  function whyHtml(question) {
    const kanji = global.KanjiCards
      ? KanjiCards.breakdownHtml(question.w, { reading: question.k, meaning: shortMeaning(question.m) }, { title: `Kanji in ${question.w}` })
      : '';
    return `<ul class="vq-words"><li class="vq-words-answer">${wordButtonHtml(question)} <span class="vq-word-text"><span lang="ja">${esc(question.w)}</span> <span class="vq-words-kana" lang="ja">${esc(question.k)}</span> — ${esc(shortMeaning(question.m))}</span></li></ul>
      ${kanji}
      ${deck()[question.w] ? '<p class="vq-tip">Review your flashcards on the <a href="flashcards.html">Flashcards page</a>.</p>' : ''}`;
  }

  function render() {
    const { round, at } = quiz;
    const over = at >= round.length;
    const done = round.filter(q => q.pick != null).length;
    $('wbk-quiz-bar-fill').style.width = `${(100 * done) / round.length}%`;
    $('wbk-quiz-progress-text').textContent = `${done} / ${round.length}`;
    $('wbk-quiz-question').classList.toggle('hidden', over);
    $('wbk-quiz-result').classList.toggle('hidden', !over);
    if (over) { renderResult(); return; }

    const q = round[at];
    const question = QUESTIONS[q.i];
    const answered = q.pick != null;
    const choices = q.order.map((k, n) => {
      const gloss = answered && question.glosses ? question.glosses[k] : answered && k === 0 ? shortMeaning(question.m) : '';
      let cls = 'sf-choice vq-choice';
      if (answered && k === 0) cls += ' correct';
      else if (answered && k === q.pick) cls += ' wrong';
      return `<button class="${cls}" data-choice="${k}" ${answered ? 'disabled' : ''}>
        <span class="sf-choice-num" aria-hidden="true">${n + 1}</span>
        <span class="vq-choice-body${gloss ? ' vq-choice-inline' : ''}">
          <span class="vq-choice-text" lang="ja">${esc(question.choices[k])}</span>
          ${gloss ? `<span class="vq-choice-en">${esc(gloss)}</span>` : ''}
        </span>
      </button>`;
    }).join('');
    // Before answering the word is in kanji alone; after, with its reading.
    const target = answered ? rubyHtml(question.t) : esc(plain(question.t));
    const verdict = !answered ? '<span>How is the underlined word read?</span>'
      : q.pick === 0 ? '<b class="sf-verdict-right">✓ Correct</b>'
        : `<b class="sf-verdict-wrong">✗ It’s ${q.order.indexOf(0) + 1}: <span lang="ja">${esc(question.choices[0])}</span></b>`;
    $('wbk-quiz-question').innerHTML = `<div class="sf-q vq-q${answered ? ` vq-q-answered${q.pick === 0 ? ' sf-q-right' : ' sf-q-wrong'}` : ''}">
      <div class="sf-q-head"><span class="sf-q-num">${at + 1}</span>${verdict}<span class="sf-item-level wbk-quiz-level">${esc(question.level)}</span></div>
      <div class="vq-sentence${answered ? ' vq-sentence-answered' : ''}" lang="ja">${rubyHtml(question.b)}<span class="vq-target${answered ? ` ${q.pick === 0 ? 'vq-right' : 'vq-wrong'}` : ''}">${target}</span>${rubyHtml(question.a)}</div>
      ${answered ? `<p class="vq-translation">${esc(question.en)}</p>` : ''}
      <div class="sf-choices vq-choices">${choices}</div>
      ${answered ? `<div class="particle-explanation sf-why vq-why">${whyHtml(question)}</div>
      <div class="vq-grade-area"><button id="btn-wbk-quiz-next" class="btn-primary vq-grade"><kbd>Enter</kbd> ${at + 1 < round.length ? 'Next' : 'See results'}</button></div>` : ''}
    </div>`;
  }

  function pick(k) {
    const q = quiz.round[quiz.at];
    if (!q || q.pick != null) return;
    q.pick = k;
    asked.add(q.i);
    render();
    const next = $('btn-wbk-quiz-next');
    if (next) next.focus({ preventScroll: true });
  }

  function next() {
    const q = quiz.round[quiz.at];
    if (!q || q.pick == null) return;
    quiz.at++;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (quiz.at >= quiz.round.length) $('btn-wbk-quiz-again').focus({ preventScroll: true });
  }

  function renderResult() {
    const { round, pool } = quiz;
    const s = score(round);
    const n = round.length;
    const missed = round.filter(q => q.pick !== 0);
    $('wbk-quiz-score').textContent = `${s} / ${n}`;
    $('wbk-quiz-score-msg').innerHTML = missed.length === 0 ? `All ${n} right. 🎉` : `<b class="sf-verdict-wrong">${missed.length} wrong</b> out of ${n}.`;
    const left = pool.filter(i => !asked.has(i)).length;
    $('wbk-quiz-missed').innerHTML = `${missed.length ? `<div class="vq-missed-title">Missed</div>
      <ul class="vq-missed-list">${missed.map(q => {
        const question = QUESTIONS[q.i];
        return `<li class="vq-missed-wrong"><span class="vq-missed-q" lang="ja">${rubyHtml(question.b)}<b>${rubyHtml(question.t)}</b>${rubyHtml(question.a)}</span><span class="vq-missed-tag"><span lang="ja">${esc(plain(question.t))}</span> is <span lang="ja">${esc(question.choices[0])}</span>, not <span lang="ja">${esc(question.choices[q.pick])}</span> — ${esc(question.w)}: ${esc(shortMeaning(question.m))}</span></li>`;
      }).join('')}</ul>` : ''}
      <p class="vq-missed-still">${left ? `${left} word${left === 1 ? '' : 's'} in this quiz not asked yet.` : 'You’ve had every word in this quiz — the next round mixes them again.'}</p>`;
    $('btn-wbk-quiz-retry').classList.toggle('hidden', !missed.length);
    $('btn-wbk-quiz-again').textContent = pool.length > ROUND ? `Next ${Math.min(ROUND, pool.length)}` : 'Again';
  }

  function goBack() {
    quiz = null;
    show('screen-chapters');
    updateStartBox();
  }

  // ─── Events ────────────────────────────────────────────────────────────────

  function init() {
    if (!$('screen-wbk-quiz')) return;
    applySettings();
    updateStartBox();
    const grid = $('wbk-grid');
    if (grid) new MutationObserver(updateStartBox).observe(grid, { childList: true });
    const info = $('wbk-overlay-kanji-info');
    if (info) new MutationObserver(updateOverlayButton).observe(info, { childList: true });

    $('btn-wbk-quiz').addEventListener('click', startPage);
    $('wbk-overlay-quiz').addEventListener('click', e => {
      const b = e.target.closest('[data-quiz-kanji]');
      if (b) startKanji(b.dataset.quizKanji);
    });
    $('wbk-quiz-opt-furigana').addEventListener('change', e => {
      settings.furigana = e.target.checked;
      save(SETTINGS_KEY, settings);
      applySettings();
    });
    $('wbk-quiz-question').addEventListener('click', e => {
      const b = e.target.closest('[data-choice]');
      if (b && !b.disabled) { pick(Number(b.dataset.choice)); return; }
      if (e.target.closest('[data-word-card]')) { toggleWord(QUESTIONS[quiz.round[quiz.at].i]); render(); return; }
      if (e.target.closest('#btn-wbk-quiz-next')) next();
    });
    $('btn-wbk-quiz-again').addEventListener('click', nextRound);
    $('btn-wbk-quiz-retry').addEventListener('click', retryMissed);
    $('btn-wbk-quiz-home').addEventListener('click', goBack);
    $('wbk-quiz-quit').addEventListener('click', goBack);

    document.addEventListener('keydown', e => {
      if (!quiz || !$('screen-wbk-quiz').classList.contains('active')) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') { e.preventDefault(); goBack(); return; }
      if (quiz.at >= quiz.round.length) {
        if (e.key === ' ' && !e.repeat && !e.target.closest('button, a')) { e.preventDefault(); nextRound(); }
        return;
      }
      const q = quiz.round[quiz.at];
      if (q.pick == null && /^[1-4]$/.test(e.key)) {
        e.preventDefault();
        pick(q.order[Number(e.key) - 1]);
      } else if (q.pick != null && (e.key === 'Enter' || e.key === ' ') && !e.repeat && !e.target.closest('[data-word-card], .kanji-card-btn, a')) {
        e.preventDefault();
        next();
      }
    }, true);

    // The data file is big: fetch it once the page has drawn.
    const later = global.requestIdleCallback || (fn => setTimeout(fn, 300));
    later(() => ensureData().then(() => { updateStartBox(); updateOverlayButton(); }).catch(() => {
      const note = $('wbk-quiz-count');
      if (note) note.textContent = 'Could not load the quiz questions — check your connection and reload.';
    }));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof window !== 'undefined' ? window : globalThis);
