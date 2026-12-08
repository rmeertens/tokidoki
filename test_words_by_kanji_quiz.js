// Checks for words-by-kanji-quiz.js, the reading quiz on the Words by Kanji
// page: its questions (from vocab-kanji-data.js) have four different
// readings with the word's own first, the kanji index, the pool for the
// kanji shown in the grid, rounds, and that the page has what the script
// looks for.
const fs = require('fs');
global.window = global;
require('./vocab-kanji-data.js');
require('./kanji-quiz-data.js');
const Q = require('./words-by-kanji-quiz.js');

let passed = 0;
let failed = 0;
function ok(cond, label) {
  if (cond) passed++;
  else { failed++; console.log('  FAIL: ' + label); }
}

const questions = Q.questionsFrom(global.VOCAB_KANJI);
ok(questions.length > 800, `plenty of questions (${questions.length})`);
ok(new Set(questions.map(q => q.key)).size === questions.length, 'no word twice');

let bad = 0;
for (const q of questions) {
  const readingOk = q.choices[0] === Q.kanaOf(q.t);
  const kanaOnly = q.choices.every(c => /^[ぁ-ゖー]+$/.test(c));
  if (!readingOk || !kanaOnly || new Set(q.choices).size !== 4 || !q.kanji.length) {
    if (bad++ < 5) console.log('  bad question:', JSON.stringify(q));
  }
}
ok(bad === 0, 'every question: the answer is the underlined word\'s reading, four different kana choices');

ok(Q.kanaOf('{出|だ}して') === 'だして', 'kanaOf reads the target');
ok(questions.some(q => q.w === '出す' && q.choices[0] === 'だして'), 'a verb is asked in the sentence\'s form');
ok(questions.filter(q => q.glosses).every(q => q.glosses.length === 4), 'other-word choices each have a gloss');
ok(questions.filter(q => !q.glosses).length > questions.length / 2, 'most questions use sound-alikes');

const index = Q.indexByKanji(questions);
ok((index['電'] || []).some(i => questions[i].w === '電話'), '電 lists 電話');
ok(Object.values(index).every(list => list.every(i => questions[i].kanji.length)), 'index points at questions');

const levelOf = Q.kanjiLevels(global.KANJI_QUIZ_DATA);
ok(levelOf['水'] === 'n5', '水 is N5');

// Pools: N5 ticked, every N5 kanji shown → only words made of N5 kanji.
const n5 = global.KANJI_QUIZ_DATA.n5.map(k => k.kanji);
const pool5 = Q.poolFor(questions, n5, ['n5'], levelOf);
ok(pool5.length > 30, `N5 pool has words (${pool5.length})`);
ok(pool5.every(i => questions[i].kanji.every(ch => levelOf[ch] === 'n5')), 'N5 pool: N5 kanji only');
const pool54 = Q.poolFor(questions, n5.concat(global.KANJI_QUIZ_DATA.n4.map(k => k.kanji)), ['n5', 'n4'], levelOf);
ok(pool54.length > pool5.length, 'N4 ticked adds words');
const poolWater = Q.poolFor(questions, ['水'], ['n5', 'n4', 'n3'], levelOf);
ok(poolWater.length > 0 && poolWater.every(i => questions[i].kanji.includes('水')), 'a search for 水 quizzes words with 水');
ok(Q.poolFor(questions, n5, [], levelOf).length === 0, 'no level ticked, no pool');

// Rounds.
let seed = 1;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const round = Q.makeRound(pool5, new Set(), rand);
ok(round.length === Q.ROUND, 'a round has ten questions');
ok(new Set(round.map(q => q.i)).size === round.length, 'no question twice in a round');
ok(round.every(q => q.order.slice().sort().join() === '0,1,2,3'), 'choices are shuffled, all four kept');
const asked = new Set(round.map(q => q.i));
const round2 = Q.makeRound(pool5, asked, rand);
ok(round2.every(q => !asked.has(q.i)), 'the next round brings words not asked yet');
ok(Q.makeRound([3, 4], new Set(), rand).length === 2, 'a small pool gives a short round');
round.forEach((q, n) => { q.pick = n < 7 ? 0 : 1; });
ok(Q.score(round) === 7, 'score counts the right answers');

// The page has what the script looks for.
const html = fs.readFileSync('words-by-kanji.html', 'utf8');
const js = fs.readFileSync('words-by-kanji-quiz.js', 'utf8');
const ids = new Set([...js.matchAll(/\$\('([a-z0-9-]+)'\)/g)].map(m => m[1]).filter(id => !/^btn-wbk-quiz-next$/.test(id)));
for (const id of ids) ok(html.includes(`id="${id}"`), `words-by-kanji.html has #${id}`);
ok(/<script src="words-by-kanji-quiz\.js\?v=\d+"><\/script>/.test(html), 'the page loads the quiz');
ok(!/<script src="vocab-kanji-data\.js/.test(html), 'the data file is loaded only when needed');
const src = /DATA_SRC = '([^']+)'/.exec(js)[1];
ok(fs.existsSync(src.split('?')[0]), 'DATA_SRC exists');

console.log(`${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
