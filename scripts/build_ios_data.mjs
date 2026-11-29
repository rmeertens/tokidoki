// Writes the data the iOS app (ios/) ships with, from the site's own data
// files, so both show the same kana, words and phrases:
//
//   node scripts/build_ios_data.mjs          rewrite ios/Tokidoki/Data/*.json
//   node scripts/build_ios_data.mjs --check  exit 1 if any of them is stale
//
// Re-run it after changing kana.js, vocabulary-data.js, phrases-data.js or
// tourist-phrases-data.js; test_ios.js fails while the JSON is stale.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'ios', 'Tokidoki', 'Data');

function browserGlobals(...files) {
  const g = {};
  for (const f of files) {
    new Function('window', 'globalThis', 'self', readFileSync(join(root, f), 'utf8')).call(g, g, g, g);
  }
  return g;
}

// Notes on the site are HTML; the app shows plain text.
const text = html => html && html
  .replace(/<[^>]+>/g, '')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
  .replace(/\s+/g, ' ').trim();

export function build() {
  const g = browserGlobals('kana.js', 'vocabulary-data.js', 'phrases-data.js');
  const tourist = createRequire(import.meta.url)(join(root, 'tourist-phrases-data.js'));

  const kana = {
    hiragana: g.KANA_DATA.hiragana.map(({ kana, romaji }) => ({ kana, romaji })),
    katakana: g.KANA_DATA.katakana.map(({ kana, romaji }) => ({ kana, romaji })),
  };

  const vocab = {};
  for (const level of ['n5', 'n4', 'n3']) {
    const seen = new Set();
    vocab[level] = [];
    for (const { kanji, kana: reading, meaning } of g.VOCAB_DATA[level]) {
      const key = kanji + '|' + reading;
      if (seen.has(key)) continue;
      seen.add(key);
      vocab[level].push({ kanji, kana: reading, meaning });
    }
  }

  const phrase = p => {
    const out = { jp: p.jp, en: text(p.en) };
    if (p.ro) out.ro = p.ro;
    if (p.note) out.note = text(p.note);
    return out;
  };
  const travel = tourist.SECTIONS.map(s => ({
    id: 'travel-' + s.id,
    group: 'travel',
    emoji: '🧳',
    title: s.title,
    titleEn: s.title,
    blurb: text(s.intro) || '',
    phrases: s.items.map(it => phrase(it.ask || it)),
  }));
  const phrases = {
    groups: [{ id: 'travel', title: 'Japanese for tourists' }, ...g.PHRASE_GROUPS],
    categories: [
      ...travel,
      ...g.PHRASES_DATA.map(c => ({
        id: c.id, group: c.group, emoji: c.emoji, title: c.title, titleEn: c.titleEn,
        blurb: text(c.blurb), phrases: c.phrases.map(phrase),
      })),
    ],
  };

  return {
    'kana.json': JSON.stringify(kana) + '\n',
    'vocab.json': JSON.stringify(vocab) + '\n',
    'phrases.json': JSON.stringify(phrases, null, 1) + '\n',
  };
}

// The names of the files that differ from what build() gives.
export function stale() {
  return Object.entries(build())
    .filter(([name, json]) => {
      const file = join(outDir, name);
      return !existsSync(file) || readFileSync(file, 'utf8') !== json;
    })
    .map(([name]) => name);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--check')) {
    const names = stale();
    if (names.length) {
      console.error('Stale: ' + names.join(', ') + ' — run node scripts/build_ios_data.mjs');
      process.exit(1);
    }
    console.log('iOS data is up to date');
  } else {
    for (const [name, json] of Object.entries(build())) writeFileSync(join(outDir, name), json);
    console.log('Wrote ' + Object.keys(build()).join(', ') + ' to ios/Tokidoki/Data');
  }
}
