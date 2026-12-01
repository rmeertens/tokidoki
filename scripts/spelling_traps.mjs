// Spelling traps in the N5 / N4 words: the sounds learners can hear but not
// spell for sure — small ゃゅょ (しゅ or しゅう?), long vowels (こ or こう,
// せ or せい, and the few おお words), small っ, ぱ / ば after ん or っ
// (出発 しゅっぱつ, 三本 さんぼん), づ / ぢ, and in katakana ー and ッ.
//
// Used by scripts/render_spelling_guide.mjs (the printable list) and
// test_spelling_guide.js.
//
// Words written with kanji are taken kanji by kanji from guess-words-data.js
// ("出:しゅっ 発:ぱつ"), so a trap is found in the kanji it belongs to: a
// long vowel or a short ゃゅょ sound only in an on'yomi (校 こう, 去 きょ),
// a sound change only where that kanji is usually read otherwise (発 はつ →
// 出発 しゅっぱつ). Words the split doesn't cover (今日, 時計, katakana and
// hiragana words) are read as a whole.
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require("../guess-words-data.js");
require("../vocabulary-data.js");
require("../kanji-quiz-data.js");
require("../kanji-info-data.js");

export const LEVELS = ["N5", "N4"];

const kata2hira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const isKanji = (ch) => /[㐀-鿿々〆ヶ]/.test(ch);

const VOICE = { か: "が", き: "ぎ", く: "ぐ", け: "げ", こ: "ご", さ: "ざ", し: "じ", す: "ず", せ: "ぜ", そ: "ぞ", た: "だ", ち: "ぢ", つ: "づ", て: "で", と: "ど", は: "ば", ひ: "び", ふ: "ぶ", へ: "べ", ほ: "ぼ" };
const HALF = { は: "ぱ", ひ: "ぴ", ふ: "ぷ", へ: "ぺ", ほ: "ぽ" };
const O_ROW = "おこごそぞとどのほぼぽもよろょ";
const U_ROW = "うくぐすずつづぬふぶぷむゆるゅ";
const E_ROW = "えけげせぜてでねへべぺめれ";
const A_ROW = "あかがさざただなはばぱまやらわゃ";
const I_ROW = "いきぎしじちぢにひびぴみり";

// The kinds of trap, in the order the list shows their tags.
export const KINDS = {
  small: { tag: "ゃゅょ", name: "small ゃ ゅ ょ" },
  long: { tag: "long", name: "long vowel (おう, えい, ゅう…)" },
  oo: { tag: "おお", name: "おお / ええ, not おう / えい" },
  short: { tag: "short", name: "short, though it sounds long" },
  tsu: { tag: "っ", name: "small っ" },
  p: { tag: "ぱ", name: "は-row turns ぱ / ば" },
  voice: { tag: "が", name: "voiced (か → が, さ → ざ…)" },
  dzu: { tag: "づ", name: "づ / ぢ, not ず / じ" },
  bar: { tag: "ー", name: "katakana long ー" },
  ka: { tag: "ッャ", name: "katakana ッ / small ャ ィ ェ…" },
  special: { tag: "★", name: "special reading of the whole word" },
};

// Each kanji's readings (kanji-quiz-data.js): on'yomi in hiragana, kun'yomi
// without okurigana.
const READINGS = new Map();
for (const k of Object.values(globalThis.KANJI_QUIZ_DATA).flat()) {
  const split = (r) => (r || "").split("・").filter(Boolean);
  READINGS.set(k.kanji, {
    on: split(k.on).map(kata2hira),
    kun: [...new Set(split(k.kun).map((r) => r.split(".")[0].replace(/-/g, "")))].filter(Boolean),
  });
}
// Kanji outside the JLPT lists (丈 of 大丈夫) from kanji-info-data.js.
for (const [kanji, k] of Object.entries(globalThis.KANJI_INFO)) {
  if (READINGS.has(kanji)) continue;
  const split = (r) => (r || "").split("・").filter(Boolean);
  READINGS.set(kanji, { on: split(k.on).map(kata2hira), kun: split(k.kun).map((r) => r.replace(/-/g, "")) });
}
const isOn = (kanji, dict) => (READINGS.get(kanji)?.on || []).includes(dict);

// How a kanji's dictionary reading may sound inside a word: voiced or ぱ at
// the start (紙 かみ → てがみ, 発 はつ → しゅっぱつ), っ at the end (学 がく
// → がっこう, 十 じゅう → じゅっぷん).
function variants(dict) {
  const firsts = [dict[0], VOICE[dict[0]], HALF[dict[0]]].filter(Boolean);
  const ends = [dict.slice(1)];
  if ("つくちき".includes(dict.at(-1)) && dict.length > 1) ends.push(dict.slice(1, -1) + "っ");
  if (dict.endsWith("ゅう")) ends.push(dict.slice(1, -1) + "っ", dict.slice(1, -2) + "っ");
  return firsts.flatMap((f) => ends.map((e) => f + e));
}

// The traps in one kanji's kana s (its dictionary reading dict), as
// [{ kind, at, len }] (at: index in s).
function pieceTraps(kanji, dict, s) {
  const out = [];
  const add = (kind, at, len = 1) => out.push({ kind, at, len });
  const chars = [...s];
  const on = isOn(kanji, dict);
  chars.forEach((c, i) => {
    if ("ゃゅょ".includes(c)) {
      add("small", i - 1, 2);
      // A short ゅ / ょ in an on'yomi: 去 きょ, 書 しょ, 出 しゅつ, 食
      // しょく (no う).
      if (on && chars[i + 1] !== "う" && c !== "ゃ") add("short", i - 1, 2);
    }
    if (c === "づ" || c === "ぢ") add("dzu", i);
  });
  if (on) {
    const last = chars.at(-1), prev = chars.at(-2);
    // The whole long syllable: きゅう, not just ゅう.
    if (last === "う" && prev && (O_ROW + U_ROW).includes(prev)) add("long", "ゃゅょ".includes(prev) ? chars.length - 3 : chars.length - 2, "ゃゅょ".includes(prev) ? 3 : 2);
    if (last === "い" && prev && E_ROW.includes(prev)) add("long", chars.length - 2, 2);
  } else {
    // おお, とお, こお (大, 遠, 氷).
    chars.forEach((c, i) => {
      if (c === "お" && i > 0 && O_ROW.includes(chars[i - 1]) && chars[i - 1] !== "ょ") add("oo", i - 1, 2);
    });
  }
  if (s.endsWith("っ") && !dict.endsWith("っ")) add("tsu", chars.length - 1);
  // A changed first sound, unless the kanji is also read that way anyway
  // (神 しん / じん).
  const r = READINGS.get(kanji);
  const own = r && [...r.on, ...r.kun].some((x) => x === s || x.slice(0, -1) + "っ" === s);
  if (s[0] !== dict[0] && !own) add("はひふへほ".includes(dict[0]) ? "p" : "voice", 0);
  return out;
}

// Line a word's kanji pieces ("出:しゅつ 発:はつ") up with its kana: the
// kanji of each piece with its dictionary reading and the kana it has here,
// and kana as they are. Null if they don't line up.
function align(word, kana, pieces) {
  word = word.map((c, i) => (c === "々" ? word[i - 1] : c));
  const go = (i, pos, j) => {
    if (i === word.length) return pos === kana.length && j === pieces.length ? [] : null;
    const p = pieces[j];
    if (p && p[0].join("") === word.slice(i, i + p[0].length).join("")) {
      for (const v of variants(p[1])) {
        if (kana.slice(pos, pos + v.length) !== v) continue;
        const rest = go(i + p[0].length, pos + v.length, j + 1);
        if (rest) return [{ kanji: p[0].join(""), dict: p[1], kana: v, at: pos }, ...rest];
      }
      return null;
    }
    if (isKanji(word[i]) || kana[pos] !== kata2hira(word[i])) return null;
    const rest = go(i + 1, pos + 1, j);
    return rest && [{ kana: word[i], at: pos }, ...rest];
  };
  return go(0, 0, 0);
}

// Traps in a word read as a whole (今日 きょう, 時計 とけい, katakana).
function wholeTraps(kana) {
  const out = [];
  const add = (kind, at, len = 1) => out.push({ kind, at, len });
  const chars = [...kana];
  chars.forEach((c, i) => {
    const p = chars[i - 1];
    if ("ゃゅょ".includes(c) && p) add("small", i - 1, 2);
    if ("ャュョァィゥェォヮ".includes(c) && p) add("ka", i - 1, 2);
    if (c === "っ") add("tsu", i);
    if (c === "ッ") add("tsu", i);
    if (c === "ー") add("bar", i - 1, 2);
    if (c === "づ" || c === "ぢ") add("dzu", i);
    if (!p) return;
    if (c === "う" && (O_ROW + "ゅ").includes(p)) add("long", "ゅょ".includes(p) && i > 1 ? i - 2 : i - 1, "ゅょ".includes(p) && i > 1 ? 3 : 2);
    if (c === "い" && E_ROW.includes(p)) add("long", i - 1, 2);
    if (c === "お" && O_ROW.includes(p)) add("oo", i - 1, 2);
    if (c === "え" && E_ROW.includes(p)) add("oo", i - 1, 2);
    if (c === "あ" && A_ROW.includes(p)) add("long", i - 1, 2);
    if (c === "い" && I_ROW.includes(p) && chars[i + 1] !== undefined) add("long", i - 1, 2);
  });
  return out;
}

// Hiragana words: a ゅう / ょう, っ or long vowel that isn't just a verb or
// adjective ending (思う, 青い).
function hiraganaTraps(kana) {
  return wholeTraps(kana).filter((t) => !(t.kind === "long" && t.at + t.len === kana.length && /[うい]$/.test(kana) && !/[ょゅ]う$|[おこそとのほもよろ]う$/.test(kana.slice(-2))));
}

// One entry per word: { word, kana, meaning, level, traps: [{ kind, at, len }]
// in the kana, source: "kanji" | "whole" | "hiragana" | "katakana" }.
export function trapWords() {
  const seen = new Set();
  const out = [];
  const split = new Map(globalThis.GUESS_WORDS.map((w) => [w[0] + "|" + w[1], w]));
  for (const level of LEVELS) {
    for (const v of globalThis.VOCAB_DATA[level.toLowerCase()]) {
      const key = v.kanji + "|" + v.kana;
      if (seen.has(key) || /[～〜]/.test(v.kanji)) continue;
      seen.add(key);
      const g = split.get(key);
      let traps = [], source;
      if (g) {
        source = "kanji";
        const parts = align([...v.kanji], v.kana, g[4].split(" ").map((p) => { const [k, r] = p.split(":"); return [[...k], r]; }));
        const ok = !!parts;
        if (parts) for (const p of parts) {
          if (!p.kanji) continue;
          const t = [...p.kanji].length === 1 ? pieceTraps(p.kanji, p.dict, p.kana) : [{ kind: "special", at: 0, len: 0 }, ...wholeTraps(p.kana)];
          traps.push(...t.map((x) => ({ ...x, at: x.at + p.at })));
        }
        if (!ok) { traps = [...wholeTraps(v.kana), { kind: "special", at: 0, len: 0 }]; source = "whole"; }
      } else if (/[一-鿿々]/.test(v.kanji)) {
        source = "whole";
        traps = wholeTraps(v.kana);
        traps.push({ kind: "special", at: 0, len: 0 });
      } else if (/[ァ-ヶ]/.test(v.kanji)) {
        source = "katakana";
        traps = wholeTraps(v.kana);
      } else {
        source = "hiragana";
        traps = hiraganaTraps(v.kana);
      }
      // Keep one of each place; "short" and "small" may share it.
      const uniq = [];
      for (const t of traps) if (!uniq.some((u) => u.kind === t.kind && u.at === t.at)) uniq.push(t);
      if (!uniq.some((t) => t.kind !== "special")) {
        if (source !== "whole") continue;
      }
      out.push({ word: v.kanji, kana: v.kana, meaning: v.meaning, level, traps: uniq, source });
    }
  }
  return out;
}

// The on'yomi of the N5 / N4 words, to learn the length once per kanji:
// { small: rows for the ゃゅょ syllables (きょ: short 去, long 京 教…,
// other 曲 きょく), plain: rows for the other sounds with a long form
// (こ / こう, せ / せい) }. Each kanji comes with a word it's in.
export function kanjiSounds() {
  const words = globalThis.GUESS_WORDS.filter((w) => LEVELS.includes(w[3]));
  const seen = new Map(); // kanji|reading → example word
  for (const w of words) {
    const parts = align([...w[0]], w[1], w[4].split(" ").map((p) => { const [k, r] = p.split(":"); return [[...k], r]; }));
    if (!parts) continue;
    for (const p of parts) {
      if (!p.kanji || [...p.kanji].length !== 1 || !isOn(p.kanji, p.dict)) continue;
      const key = p.kanji + "|" + p.dict;
      const old = seen.get(key);
      // The best example: read just so (not 誕生日 for 生 しょう), N5, short.
      const rank = (e) => [e.exact ? 0 : 1, e.level === "N5" ? 0 : 1, e.word.length];
      const mine = rank({ exact: p.kana === p.dict, level: w[3], word: w[0] });
      const cmp = (a, b) => a.reduce((d, x, i) => d || x - b[i], 0);
      const better = !old || cmp(mine, rank(old)) < 0;
      if (better) seen.set(key, { kanji: p.kanji, reading: p.dict, word: w[0], kana: w[1], level: w[3], exact: p.kana === p.dict });
    }
  }
  const small = new Map(), plain = new Map();
  const row = (map, key) => {
    if (!map.has(key)) map.set(key, { sound: key, short: [], long: [], other: [] });
    return map.get(key);
  };
  for (const e of seen.values()) {
    if (!e.exact) continue;
    const r = e.reading;
    const i = [...r].findIndex((c) => "ゃゅょ".includes(c));
    if (i > 0) {
      const syl = r.slice(i - 1, i + 1);
      const slot = r === syl ? "short" : r === syl + "う" ? "long" : "other";
      row(small, syl)[slot].push(e);
    } else if (r.length === 2 && ((r[1] === "う" && (O_ROW + U_ROW).includes(r[0])) || (r[1] === "い" && E_ROW.includes(r[0])))) {
      row(plain, r[0]).long.push(e);
    } else if (r.length === 1 && (O_ROW + U_ROW + E_ROW).includes(r)) {
      row(plain, r).short.push(e);
    }
  }
  const order = (a, b) => a.sound.localeCompare(b.sound, "ja");
  const sortEntries = (r) => { for (const k of ["short", "long", "other"]) r[k].sort((a, b) => a.reading.localeCompare(b.reading, "ja") || a.kanji.localeCompare(b.kanji, "ja")); return r; };
  return {
    small: [...small.values()].map(sortEntries).sort(order),
    plain: [...plain.values()].filter((r) => r.long.length).map(sortEntries).sort(order),
  };
}
