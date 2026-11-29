// Writes app/src/test/resources/sync-fixtures.json: random snapshots and what
// the website's sync-merge.js makes of them, which SyncMergeTest checks the
// Kotlin port against. Re-run after changing sync-merge.js:
//   node android/scripts/sync_fixtures.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const M = require('../../sync-merge.js');

let seed = 12345;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const int = n => Math.floor(rnd() * n);
const pick = a => a[int(a.length)];
const IDS = ['3_いく_masu', '3_いく_te', '8_いる_need_nai', 'adj:やすい:adj-present', 'kana_hiragana_あ', 'kana_katakana_ア',
  'kanjiquiz_n5_kanji-to-meaning_一', 'kanjiquiz_n5_meaning-to-kanji_一', 'particle_wa1', 'tr_1_0_ja-to-en', 'tr_1_0_en-to-ja',
  'vocab_N5_会う_あう', 'odd\tid', 'story_word:猫'];
const NOW = 1.8e12;
const card = () => rnd() < 0.05 ? { easeFactor: 2.5, interval: 1, repetitions: 1, nextReview: NOW, extra: 1 } : {
  easeFactor: Math.round((1.3 + rnd() * 1.5) * 100) / 100, interval: int(40), repetitions: int(8), nextReview: NOW + int(4e9) - 2e9,
};
const srs = () => Object.fromEntries(IDS.filter(() => rnd() < 0.6).map(id => [id, card()]));
const days = () => Object.fromEntries(['2026-10-30', '2026-11-01', '2026-11-29'].filter(() => rnd() < 0.7)
  .map(d => [d, Object.fromEntries(['verbs', 'kana', 'other'].filter(() => rnd() < 0.6).map(k => [k, [int(50), int(10), int(900)]]))]));
const totals = () => ({ hours: Array.from({ length: 24 }, () => [int(30), int(5)]), cards: { learning: [int(90), int(20)], young: [int(90), int(9)] } });
const stats = () => ({ totalReviews: int(500), totalCorrect: int(300), streak: int(9), lastStudyDate: pick(['2026-11-28', '2026-11-29', null]), todayReviews: int(40), todayCorrect: int(30) });
const snap = () => {
  const s = {};
  if (rnd() < 0.9) s.tokidoki_srs = JSON.stringify(srs());
  if (rnd() < 0.8) s.tokidoki_daylog = JSON.stringify(days());
  if (rnd() < 0.8) s.tokidoki_review_totals = JSON.stringify(totals());
  if (rnd() < 0.8) s.tokidoki_stats = JSON.stringify(stats());
  if (rnd() < 0.5) s['tokidoki-theme'] = pick(['dark', '"light"']);
  if (rnd() < 0.5) s.tokidoki_story_words = JSON.stringify({ 猫: { r: 'ねこ' } });
  if (rnd() < 0.3) s.tokidoki_sync_uid = 'x';
  return s;
};
// A later state of `s`: some keys as they were, some changed.
const evolve = s => { const n = snap(); const out = {}; for (const k of new Set([...Object.keys(s), ...Object.keys(n)])) { const v = rnd() < 0.5 ? s[k] : n[k]; if (v != null) out[k] = v; } return out; };

const cases = [];
for (let i = 0; i < 300; i++) {
  const base = rnd() < 0.2 ? {} : M.canonical(snap());
  const local = M.canonical(evolve(base)), remote = M.canonical(evolve(base));
  // The app only ever changes these keys itself; the others it holds as the base has them.
  for (const k of Object.keys({ ...local, ...base })) {
    if (['tokidoki_srs', 'tokidoki_daylog', 'tokidoki_review_totals', 'tokidoki_stats'].includes(k)) continue;
    if (k in base) local[k] = base[k]; else delete local[k];
  }
  const merged = M.mergeAll(base, local, remote);
  const enc = M.encodeAccount(merged), remoteEnc = M.encodeAccount(remote);
  cases.push({ base, local, remote, merged, enc, decoded: M.decodeAccount(enc), diff: M.diffAccount(remoteEnc, enc).map(([f, n, v]) => [f, n, v === undefined ? null : v]) });
}
writeFileSync(fileURLToPath(new URL('../app/src/test/resources/sync-fixtures.json', import.meta.url)), JSON.stringify(cases));
console.log(cases.length + ' cases');
