// The tricky-spellings guide (scripts/spelling_traps.mjs, printed by
// scripts/render_spelling_guide.mjs): the traps found in the N5 / N4 words,
// what each word's "watch" column says, and the kanji-by-sound tables.
const fs = require('fs');

let failed = 0;
const check = (ok, msg) => { if (!ok) { failed++; console.error('FAIL:', msg); } };

(async () => {
  const { trapWords, kanjiSounds } = await import('./scripts/spelling_traps.mjs');
  const { trapNotes, markedReading, guideHtml, OUT } = await import('./scripts/render_spelling_guide.mjs');
  const words = trapWords();
  const find = (word, kana) => words.find((w) => w.word === word && (!kana || w.kana === kana));
  const notes = (word, kana) => { const w = find(word, kana); return w ? trapNotes(w).join(' · ') : '(missing)'; };

  // What the list must say about these words.
  const EXPECT = [
    ['出発', 'short しゅ · っ · ぱ not は'],
    ['去年', 'short きょ'],
    ['勉強', 'long きょう'],
    ['学校', 'っ · long こう'],
    ['一緒', 'っ · short しょ'],
    ['先生', 'long せい'],
    ['大きい', 'おお not おう'],
    ['遠い', 'とお not とう'],
    ['十', 'long じゅう', 'じゅう'],
    ['十', 'とお not とう', 'とお'],
    ['散歩', 'ぽ not ほ'],
    ['手紙', 'が not か'],
    ['続く', 'づ not ず'],
    ['病院', 'long びょう'],
    ['住所', 'long じゅう · short しょ'],
    ['高校', 'long こう'],
    ['工場', 'long こう, じょう'],
    ['ベッド', 'ッ'],
    ['コーヒー', 'ー'],
    ['ちょっと', 'small ょ · っ'],
    ['お姉さん', 'ねえ not ねい · special reading'],
  ];
  for (const [word, want, kana] of EXPECT) check(notes(word, kana) === want, `${word}: "${notes(word, kana)}", want "${want}"`);

  // Words with no trap stay out; every word listed has one.
  for (const word of ['会う', '青い', '山', 'ラジオ', 'あの']) check(!find(word), `${word} has no trap but is listed`);
  for (const w of words) {
    check(['N5', 'N4'].includes(w.level), `${w.word}: level ${w.level}`);
    check(trapNotes(w).length > 0, `${w.word}: nothing to watch`);
    check(markedReading(w).replace(/<[^>]+>/g, '') === w.kana, `${w.word}: marked reading changes the kana`);
    for (const t of w.traps) check(t.at >= 0 && t.at + t.len <= [...w.kana].length, `${w.word}: trap ${t.kind} outside the word`);
  }
  check(words.length > 300, `only ${words.length} words`);
  check(new Set(words.map((w) => w.word + w.kana)).size === words.length, 'a word is listed twice');

  // The kanji tables: 出 is short, 週 long, 去 short, 京 / 教 long.
  const { small, plain } = kanjiSounds();
  const row = (rows, s) => rows.find((r) => r.sound === s) || { short: [], long: [], other: [] };
  const has = (list, k) => list.some((e) => e.kanji === k);
  check(has(row(small, 'しゅ').long, '週'), '週 not long しゅう');
  check(has(row(small, 'しゅ').other, '出'), '出 not under しゅ, other');
  check(has(row(small, 'きょ').short, '去'), '去 not short きょ');
  check(has(row(small, 'きょ').long, '教'), '教 not long きょう');
  check(has(row(plain, 'こ').long, '校'), '校 not long こう');
  check(has(row(plain, 'せ').long, '生'), '生 not long せい');
  for (const r of [...small, ...plain]) for (const e of [...r.short, ...r.long, ...r.other]) {
    check(e.kana.includes(e.reading), `${e.kanji}: example ${e.word} isn't read ${e.reading}`);
  }

  const html = guideHtml();
  check(html.includes('じゅっぷん') && html.includes('しゅっぱつ'), 'guide misses the counters or the example');
  check(fs.existsSync(OUT), `${OUT} missing — run node scripts/render_spelling_guide.mjs`);
  check(fs.readFileSync('kanji.html', 'utf8').includes('vocab-sheets/tokidoki-tricky-spellings-n5-n4.pdf'), 'kanji.html has no link to the guide');

  // The practice sheets: every guide word once per level, the blanks give
  // the word back, no two questions alike, the counters as in the tables.
  const { levelSheet, gapped, hint, counterItems, outFile } = await import('./scripts/render_spelling_practice.mjs');
  for (const level of ['N5', 'N4']) {
    const { a, b, c } = levelSheet(level);
    const mine = words.filter((w) => w.level === level);
    check(a.length + b.length === mine.length, `${level} practice: ${a.length + b.length} of ${mine.length} words`);
    const shownA = a.map((w) => w.word + '|' + hint(w));
    check(new Set(shownA).size === shownA.length, `${level} practice A: two questions look alike`);
    const shownB = b.map((w) => gapped(w).text + '|' + hint(w));
    check(new Set(shownB).size === shownB.length, `${level} practice B: two questions look alike`);
    for (const w of b) {
      const g = gapped(w);
      check(g.gaps.length > 0, `${level} ${w.word}: nothing to fill in`);
      let i = 0;
      check(g.text.replace(/\u0000/g, () => g.gaps[i++]) === w.kana, `${level} ${w.word}: blanks don't give the word back`);
    }
    check(c.length === 45 && c.filter((x) => x[2]).length >= 30, `${level} practice C: ${c.length} counters`);
    check(fs.existsSync(outFile(level)), `${outFile(level)} missing — run node scripts/render_spelling_practice.mjs`);
  }
  const counters = Object.fromEntries(counterItems().map(([shown, r]) => [shown, r]));
  for (const [shown, want] of [['10分', 'じゅっぷん'], ['300', 'さんびゃく'], ['6本', 'ろっぽん'], ['4人', 'よにん'], ['1日 (date)', 'ついたち'], ['8歳', 'はっさい'], ['何階', 'なんがい']]) {
    check(counters[shown] === want, `counter ${shown}: ${counters[shown]}, want ${want}`);
  }
  check(fs.readFileSync('kanji.html', 'utf8').includes('vocab-sheets/tokidoki-tricky-spellings-practice-n5.pdf'), 'kanji.html has no link to the practice sheets');

  if (failed) { console.error(`${failed} failed`); process.exit(1); }
  console.log(`spelling guide: ${words.length} words OK`);
})();
