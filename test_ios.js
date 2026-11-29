// Checks for the iOS app's data (ios/Tokidoki/Data): it must match what
// scripts/build_ios_data.mjs writes from the site's data files today.
const fs = require('fs');
const path = require('path');

let passed = 0;
let failed = 0;
function check(ok, what) {
  if (ok) passed++;
  else { failed++; console.log('  FAIL: ' + what); }
}

(async () => {
  const { build, stale } = await import('./scripts/build_ios_data.mjs');
  const names = stale();
  check(names.length === 0, 'stale: ' + names.join(', ') + ' — run node scripts/build_ios_data.mjs');

  const files = build();
  const kana = JSON.parse(files['kana.json']);
  const vocab = JSON.parse(files['vocab.json']);
  const phrases = JSON.parse(files['phrases.json']);

  check(kana.hiragana.length === kana.katakana.length && kana.hiragana.length > 100, 'both kana sets');
  for (const level of ['n5', 'n4', 'n3']) {
    check(vocab[level].length > 500, level + ' has words');
    check(vocab[level].every(w => w.kanji && w.kana && w.meaning && Object.keys(w).length === 3), level + ' words have kanji, kana and meaning only');
  }

  const groupIds = phrases.groups.map(g => g.id);
  check(groupIds[0] === 'travel', 'the tourist phrases come first');
  check(phrases.categories.every(c => groupIds.includes(c.group)), 'every category is in a group');
  check(phrases.categories.every(c => typeof c.blurb === 'string' && c.phrases.length > 0), 'every category has a blurb and phrases');
  const all = phrases.categories.flatMap(c => c.phrases);
  check(all.every(p => p.jp && p.en), 'every phrase has Japanese and English');
  check(all.every(p => !/[<>]|&[a-z]+;/.test([p.en, p.note || ''].join(' '))), 'no HTML left in the English or the notes');
  check(phrases.categories.filter(c => c.group === 'travel').every(c => c.phrases.every(p => p.ro)), 'tourist phrases keep their romaji');

  // The Xcode project picks up the app's files from the folder: every file the
  // app needs has to be inside it.
  const app = path.join(__dirname, 'ios', 'Tokidoki');
  for (const name of Object.keys(files)) check(fs.existsSync(path.join(app, 'Data', name)), name + ' is in the app folder');
  const project = fs.readFileSync(path.join(__dirname, 'ios', 'Tokidoki.xcodeproj', 'project.pbxproj'), 'utf8');
  check(/PBXFileSystemSynchronizedRootGroup;\s*path = Tokidoki;/.test(project), 'the project builds the Tokidoki folder');

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
