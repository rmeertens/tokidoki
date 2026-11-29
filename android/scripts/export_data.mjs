// Exports the website's data files into JSON assets for the Android app.
// Run from anywhere: node android/scripts/export_data.mjs
// Furigana is written as {漢字|かんじ} in every exported string.
import vm from 'vm';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const out = path.resolve(here, '../app/src/main/assets/data');
fs.mkdirSync(out, { recursive: true });

function load(files, extra = '') {
  const ctx = { console };
  ctx.window = ctx; ctx.global = ctx; ctx.globalThis = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8') + extra, ctx, { filename: f });
  return ctx;
}

const KANJI = '一-鿿㐀-䶿々〆ヵヶ〇';
const furi = s => (s || '').replace(new RegExp(`([${KANJI}]+)\\[([^\\]]+)\\]`, 'g'), '{$1|$2}');
const rubyHtml = s => (s || '')
  .replace(/<ruby>([^<]*)<rp>\(<\/rp><rt>([^<]*)<\/rt><rp>\)<\/rp><\/ruby>/g, '{$1|$2}')
  .replace(/<ruby>([^<]*)<rt>([^<]*)<\/rt><\/ruby>/g, '{$1|$2}');
const text = s => (s || '')
  .replace(/<br\s*\/?>/g, '\n').replace(/<\/(p|tr|li)>/g, '\n').replace(/<\/t[dh]>/g, '  ')
  .replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ')
  .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
const plain = s => s.replace(/\{([^|}]+)\|[^}]+\}/g, '$1');
const write = (name, data) => {
  const json = JSON.stringify(data);
  if (/[一-鿿]\[[^\]]*\]/.test(json.replace(/\{[^}]*\}/g, ''))) console.warn(`  ${name}: leftover [furigana] markup`);
  fs.writeFileSync(path.join(out, name), json);
  console.log(`${name}: ${(json.length / 1024).toFixed(0)} KB`);
};

// Kana, vocabulary, kanji
{
  const c = load(['kana.js', 'vocabulary-data.js', 'kanji-quiz-data.js']);
  write('kana.json', c.KANA_DATA);
  const vocab = {};
  for (const [lvl, words] of Object.entries(c.VOCAB_DATA)) vocab[lvl.toUpperCase()] = words.map(w => ({ word: w.kanji, kana: w.kana, meaning: w.meaning }));
  write('vocab.json', vocab);
  const kanji = {};
  for (const [lvl, list] of Object.entries(c.KANJI_QUIZ_DATA)) kanji[lvl.toUpperCase()] = list.map(k => ({ kanji: k.kanji, meaning: k.meaning, on: k.on || '', kun: k.kun || '' }));
  write('kanji.json', kanji);
}

// Verbs and adjectives, with every answer worked out by the site's conjugator
{
  const c = load(['conjugator.js', 'verbs.js'], '\n;try{this.Conjugator=Conjugator}catch(e){};try{Object.assign(this,{ALL_VERBS,VERB_CHUNKS,ALL_ADJECTIVES,ADJ_CHUNKS,getChunkCards,getAdjChunkCards,getVerbsForChunk,getAdjectivesForChunk})}catch(e){}');
  const C = c.Conjugator;
  const form = (id, fi) => ({ id, name: fi.name, nameJp: fi.nameJp, hint: fi.hint, level: fi.level, explanation: text(fi.explanation) });
  const forms = [
    ...Object.entries(C.FORM_INFO).map(([id, fi]) => form(id, fi)),
    ...Object.entries(C.ADJ_FORM_INFO).map(([id, fi]) => form(id, fi)),
  ];
  const uniq = a => [...new Set(a.filter(Boolean))];
  const verbChunks = c.VERB_CHUNKS.map(ch => ({
    id: ch.id, level: ch.level, title: ch.title, sub: ch.sub, more: !!ch.more, newForms: ch.newForms,
    words: c.getVerbsForChunk(ch).map(v => v.kanji),
    cards: c.getChunkCards(ch).map(([v, f]) => ({
      id: `${v.chapter}_${v.disambig ? v.reading + '_' + v.disambig : v.reading}_${f}`, word: v.kanji, reading: v.reading, meaning: v.meaning, type: v.type, form: f,
      answers: uniq([C.conjugateKanji(v, f), C.conjugate(v, f)]),
    })),
  }));
  const adjChunks = c.ADJ_CHUNKS.map(ch => ({
    id: ch.id, level: ch.level, title: ch.title, sub: ch.sub, more: false, newForms: ch.newForms,
    words: c.getAdjectivesForChunk(ch).map(a => a.kanji),
    cards: c.getAdjChunkCards(ch).map(([a, f]) => ({
      id: `adj:${a.reading}:${f}`, word: a.kanji, reading: a.reading, meaning: a.meaning, type: a.type, form: f,
      answers: uniq(C.adjAnswers(a, f)),
    })),
  }));
  write('conjugation.json', { forms, verbChunks, adjChunks });
}

// Particles
{
  const c = load(['particles-data.js']);
  write('particles.json', {
    list: c.PARTICLE_LIST, romaji: c.PARTICLE_ROMAJI, distractors: c.PARTICLE_DISTRACTOR_GROUPS,
    explanations: Object.fromEntries(Object.entries(c.PARTICLE_EXPLANATIONS).map(([k, v]) => [k, text(v)])),
    items: c.PARTICLE_QUIZ_ITEMS.map(q => ({ id: q.id, level: q.level, particle: q.particle, en: q.en, before: rubyHtml(q.beforeHtml), after: rubyHtml(q.afterHtml) })),
  });
}

// Sentences, in the site's chunks
{
  const c = load(['sentences-data.js', 'sentence-chunks.js']);
  write('sentences.json', c.SENTENCE_CHUNKS.map(ch => ({
    id: ch.id, level: ch.level, title: ch.title, sub: ch.sub,
    sentences: ch.sentences.map(ref => {
      const [set, i] = ref.split(':');
      const s = c.TRANSLATE_SENTENCES[set][i];
      return { id: `tr_${set}_${i}`, ja: rubyHtml(s.jaHtml), en: s.en };
    }),
  })));
}

// Stories and memes share one glossary and grammar list
{
  const c = load(['stories-data.js', 'memes-data.js', 'memes-data-2.js']);
  const gloss = c.STORY_GLOSSARY;
  const sentence = s => ({
    en: s.en,
    tokens: s.jp.split(' ').filter(Boolean).map(tok => {
      const [shown, key] = tok.split('>');
      const t = furi(shown);
      const k = key || plain(t);
      return gloss[k] ? { t, k } : { t };
    }),
    grammar: (s.grammar || []).map(g => { const i = g.indexOf(':'); return i < 0 ? { id: g } : { id: g.slice(0, i), snip: g.slice(i + 1) }; })
      .filter(g => c.STORY_GRAMMAR[g.id]),
  });
  const stories = c.STORIES_DATA.map(s => ({ id: s.id, level: s.level.toUpperCase(), title: furi(s.title), titleEn: s.titleEn, sentences: s.sentences.map(sentence) }));
  const memes = c.MEMES_DATA.map(m => ({
    id: m.id, level: m.level.toUpperCase(), size: m.size, kind: m.kind, emoji: m.emoji, title: furi(m.title), titleEn: m.titleEn,
    punch: text(m.punch), sentences: m.sentences.map(sentence),
  }));
  write('reading.json', {
    glossary: Object.fromEntries(Object.entries(gloss).map(([k, [r, m, p]]) => [k, { r, m, p }])),
    grammar: c.STORY_GRAMMAR, stories, memes,
  });
}

// News
{
  const c = load(['news-data.js']);
  write('news.json', c.NEWS_ITEMS.map(n => ({
    id: n.id, date: n.date, emoji: n.emoji, titleEn: n.titleEn, sources: n.sources, quiz: n.quiz,
    levels: Object.fromEntries(Object.entries(n.levels).map(([lvl, l]) => [lvl, {
      title: furi(l.title), lines: l.lines.map(([jp, en, note]) => ({ jp: furi(jp), en, note: note ? furi(note) : null })),
    }])),
  })));
}

// Phrases, with each category's story, and the tourist phrasebook
{
  const c = load(['phrases-data.js', 'phrases-stories.js', 'tourist-phrases-data.js']);
  write('phrases.json', {
    groups: c.PHRASE_GROUPS,
    categories: c.PHRASES_DATA.map(p => {
      const st = c.PHRASE_STORIES[p.id];
      return {
        id: p.id, group: p.group, emoji: p.emoji, title: furi(p.title), titleEn: p.titleEn, blurb: text(p.blurb),
        phrases: p.phrases.map(x => ({ jp: furi(x.jp), en: x.en, note: text(x.note) })),
        story: st ? { title: furi(st.title), titleEn: st.titleEn, lines: st.lines.map(([who, jp, en]) => ({ who, jp: furi(jp), en })) } : null,
      };
    }),
    tourist: (() => {
      const byId = {};
      for (const s of c.TOURIST_PHRASES.SECTIONS) for (const it of s.items) { const p = it.ask || it; byId[p.id] = p; }
      const one = p => ({ ro: p.ro, en: p.en, jp: furi(p.jp), note: text(p.note), who: p.who || null });
      return c.TOURIST_PHRASES.SECTIONS.map(s => ({
        id: s.id, title: s.title, intro: text(s.intro),
        items: s.items.map(i => i.ask
          ? { ...one(i.ask), answers: i.answers.map(id => one(byId[id])), answerNote: text(i.answerNote) }
          : one(i)),
      }));
    })(),
  });
}
