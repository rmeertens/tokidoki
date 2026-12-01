#!/usr/bin/env node
// Practice sheets for the tricky-spellings guide, one per level:
// vocab-sheets/tokidoki-tricky-spellings-practice-n5.pdf (and n4).
//
// The same words as the guide (scripts/spelling_traps.mjs), as exercises
// to fill in by hand, in a fixed shuffled order:
//   A. every word with kanji: write its reading in hiragana;
//   B. the hiragana words (ちょっと, りっぱ), from their English alone:
//      write them in hiragana;
//   C. the katakana words (ノート, ベッド), from their English: write them;
//   D. numbers with a counter (6本, 10分, 300, 4人): write how they're read.
// No boxes or letters to go on: where the っ / ー / ゃ / う goes is the
// question.
// The answers, coloured and with what to watch, are on the last pages.
//
//   node scripts/render_spelling_practice.mjs [--html <dir>]
//   node scripts/stamp_sheet_belts.mjs vocab-sheets
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { trapWords, LEVELS } from "./spelling_traps.mjs";
import { markedReading, trapNotes, shortMeaning, COUNTERS, SPECIAL } from "./render_spelling_guide.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
export const outFile = (level) => path.join(ROOT, "vocab-sheets", `tokidoki-tricky-spellings-practice-${level.toLowerCase()}.pdf`);
const title = (level) => `Tokidoki — Tricky Japanese spellings: ${level} practice`;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const plain = (s) => s.replace(/<[^>]+>/g, "");

function hash(s) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
  return h;
}
const shuffled = (list, key, salt) => list.slice().sort((a, b) => hash(salt + key(a)) - hash(salt + key(b)) || key(a).localeCompare(key(b)));

// ─── Numbers and counters ────────────────────────────────────────────────────

// [shown, reading, changed?] for every cell of the guide's two tables: 6本 ろっぽん,
// 300 さんびゃく, 4人 よにん, 1日 (date) ついたち.
export function counterItems() {
  const items = [];
  for (const r of COUNTERS.slice(1)) {
    const n = r[0] === "?" ? "何" : r[0];
    COUNTERS[0].slice(2).forEach((head, c) => {
      const reading = plain(r[c + 2]);
      if (reading === "—") return;
      const k = head.split(" ")[0];
      let shown = n + k;
      if (k === "百") shown = n === "何" ? "何百" : String(Number(n) * 100);
      if (k === "千") shown = n === "何" ? "何千" : String(Number(n) * 1000);
      items.push([shown, reading, r[c + 2].includes("<b>")]);
    });
  }
  for (const r of SPECIAL.slice(1)) {
    const n = r[0] === "?" ? "何" : r[0];
    SPECIAL[0].slice(1).forEach((head, c) => {
      const k = head.split(" ")[0];
      const reading = plain(r[c + 1]);
      let shown = n + k;
      if (k === "つ" && n === "10") return; // とお, but 10つ isn't written
      if (k === "つ" && n === "何") return; // いくつ
      if (k === "日") shown += " (date)";
      items.push([shown, reading, r[c + 1].includes("<b>")]);
    });
  }
  return items;
}

// ─── One level ───────────────────────────────────────────────────────────────

const COUNT_ITEMS = 45;

export function levelSheet(level) {
  const words = trapWords().filter((w) => w.level === level);
  const key = (w) => w.word + "|" + w.kana;
  const a = shuffled(words.filter((w) => w.source === "kanji" || w.source === "whole"), key, level + "A");
  // The kana words are written from their English alone: boxes would give
  // away where the っ, ー and う go.
  const b = shuffled(words.filter((w) => w.source === "hiragana"), key, level + "B");
  const k = shuffled(words.filter((w) => w.source === "katakana"), key, level + "K");
  // Counters: mostly the forms that change (bold in the guide's tables),
  // a few that don't.
  const all = shuffled(counterItems(), (x) => x[0], level + "C");
  const changed = all.filter((x) => x[2]);
  const same = all.filter((x) => !x[2]);
  const c = shuffled([...changed.slice(0, COUNT_ITEMS - 9), ...same.slice(0, 9)], (x) => x[0], level + "C2");
  return { level, a, b, k, c };
}

// Hints for words written alike: 十 is じゅう as a number, とお counting things.
const HINTS = { "十|じゅう": "Ten (the number)", "十|とお": "Ten (things: ひとつ, ふたつ…)" };
// Kana words are asked by their English only, so it must point to one word
// (ええ and そう are both "Yes" in the list; やっと and とうとう both "At
// last"), without spelling it out (not "lit: white shirt").
const KANA_HINTS = {
  // Hiragana
  "ああ": "Ah! Oh! (surprise)", "あっち": "Over there (casual)", "こっち": "This way (casual)",
  "そっち": "There, by you (casual)", "どっち": "Which one? (casual)",
  "いいえ": "No (polite)", "ええ": "Yes (softer than はい)", "そう": "So, that's right",
  "さあ": "Come on! / Hmm…", "じゃ": "Well then (casual)", "そうして": "And then, like that",
  "ちょっと": "A little, a bit", "どうして": "Why", "どうぞ": "Please, go ahead", "どうも": "Thanks; very",
  "まっすぐ": "Straight ahead", "もう": "Already", "もっと": "More", "ゆっくりと": "Slowly",
  "りっぱ": "Splendid, fine", "おじいさん": "Grandfather", "おばあさん": "Grandmother",
  "すっと": "Swiftly, quietly", "とうとう": "In the end, after all", "やっと": "At last (with relief)",
  "しっかり": "Firmly, steadily", "いらっしゃる": "To come / go (honorific)", "おっしゃる": "To say (honorific)",
  "ちっとも": "Not at all (+ negative)", "さっき": "A little while ago", "すっかり": "Completely",
  "ごちそう": "A feast, a treat", "はっきり": "Clearly", "おもちゃ": "Toy", "びっくりする": "To be surprised",
  "こう": "Like this, in this way", "きっと": "Surely, certainly", "もうすぐ": "Very soon",
  // Katakana
  "カップ": "Cup (a mug, a teacup)", "コップ": "Glass (to drink from)",
  "ワイシャツ": "Dress shirt (for work)", "シャツ": "Shirt",
  "アパート": "Apartment", "デパート": "Department store", "カレー": "Curry (and rice)",
  "ストーブ": "Heater (stove)", "フィルム": "Film (for a camera)", "パーティー": "Party",
  "ページ": "Page", "メートル": "Metre", "レコード": "Record (vinyl)",
  "オートバイ": "Motorbike", "パート": "Part-time job", "オーバー": "Overcoat",
  "チェックする": "To check", "コピーする": "To copy", "スポーツ": "Sport(s)",
};
export const hint = (w) => HINTS[w.word + "|" + w.kana]
  || ((w.source === "hiragana" || w.source === "katakana") && KANA_HINTS[w.kana]) || shortMeaning(w.meaning);
// Other spellings that count too.
export const ALTS = { "コンピュータ": ["コンピューター"], "パーティー": ["パーティ"] };

export function sheetHtml(level) {
  const { a, b, k, c } = levelSheet(level);
  let n = 0;
  const numA = a.map((w) => ({ n: ++n, w }));
  const numB = b.map((w) => ({ n: ++n, w }));
  const numK = k.map((w) => ({ n: ++n, w }));
  const numC = c.map(([shown, reading]) => ({ n: ++n, shown, reading }));
  // The questions, or the same pages with the answers written in: every
  // answer in its question's place, the same size, so the answers' first
  // page answers page 1. Laid out here, not by the browser, so both halves
  // break the same way: fixed heights, and each page's share of a section as
  // its own grid, numbered down the left column first.
  const PAGE = 268; // mm of content on an A4 page (271, less a little slack)
  const ROW = 9, HEAD = 23, H2 = 11.5, INTRO = 6, MIN_ROWS = 3;
  const body = (answers) => {
    let left = PAGE;
    let html = `<div class="head"><h1>Tricky spellings: ${level} practice${answers ? " — answers" : ""}</h1>
<p class="intro">Every ${level} word that's easy to say and hard to spell — small ゃ ゅ ょ, long vowels (おう, えい, the few おお), small っ, ぱ / ば —
in a mixed-up order. Write without looking, then check with the answers after the questions, laid out the same way; each answer says what to watch.
The rules are in the guide, tokidoki-tricky-spellings-n5-n4.pdf (tokidoki.meertens.dev, Printables).</p></div>`;
    left -= HEAD;
    const newPage = () => { html += `<div class="page"></div>`; left = PAGE; };
    const section = (title, intro, cols, cells, cls) => {
      const head = H2 + (intro ? INTRO : 0);
      if (left < head + MIN_ROWS * ROW) newPage();
      html += `<div class="h2"><h2>${title}</h2></div>${intro ? `<p class="intro one">${intro}</p>` : ""}`;
      left -= head;
      let i = 0;
      while (i < cells.length) {
        let rows = Math.floor(left / ROW);
        if (rows < 1) { newPage(); rows = Math.floor(left / ROW); }
        const take = Math.min(cells.length - i, rows * cols);
        const used = Math.ceil(take / cols);
        html += `<div class="cols c${cols}" style="grid-template-rows: repeat(${used}, ${ROW}mm)">${cells.slice(i, i + take).map((c) => `<div class="q ${cls}">${c}</div>`).join("")}</div>`;
        left -= used * ROW;
        i += take;
        if (i < cells.length) newPage();
      }
    };
    section(`A · Write the reading in hiragana (${numA.length})`, "", 2, numA.map(({ n, w }) => `<span class="n">${n}</span><span class="w">${esc(w.word)}</span>${answers
      ? `<span class="a">${markedReading(w)}</span><span class="m note">${esc(trapNotes(w).join(" · "))}</span>`
      : `<span class="m">${esc(hint(w))}</span>`}`), "");
    section(`B · Write in hiragana (${numB.length})`, "Watch the small っ, the small ゃ ゅ ょ and the long vowels (おう, いい, ああ).", 4,
      numB.map(({ n, w }) => `<span class="n">${n}</span>${answers
        ? `<span class="kana">${markedReading(w)}</span><span class="m note">${esc(trapNotes(w).join(" · "))}</span>`
        : `<span class="en">${esc(hint(w))}</span>`}`), "kata");
    section(`C · Write in katakana (${numK.length})`, "Watch the long ー, the small ッ and the small ャ ュ ョ ィ ェ ォ.", 4,
      numK.map(({ n, w }) => `<span class="n">${n}</span>${answers
        ? `<span class="kana">${markedReading(w)}</span><span class="m note">${esc([...trapNotes(w), ...(ALTS[w.kana] || []).map((x) => "or " + x)].join(" · "))}</span>`
        : `<span class="en">${esc(hint(w))}</span>`}`), "kata");
    section(`D · How do you read these? (${numC.length})`, "Numbers with a counter: 1, 6, 8, 10 often take っ, 3 and 何 often ば / ぱ, and 4, 7, 9 have their own forms.", 4,
      numC.map(({ n, shown, reading }) => `<span class="n">${n}</span><span class="w">${esc(shown).replace(" (date)", '<small>date</small>')}</span>${answers ? `<span class="a">${esc(reading)}</span>` : ""}`), "cnt");
    return html;
  };
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><title>${esc(title(level))}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  @page { size: A4; }
  body { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; color: #1a1a1a; font-size: 8.4pt; line-height: 1.38; }
  .jp, .q .w, .q .kana, .ans .r, .ans .w { font-family: 'IPAPGothic', 'IPAGothic', 'Noto Sans CJK JP', sans-serif; }
  h1 { font-size: 15pt; }
  h2 { font-size: 11pt; margin: 3mm 0 1.5mm; padding: 1mm 2mm; background: #f3ece0; border-left: 1.2mm solid #b3261e; break-after: avoid; }
  .intro { font-size: 8.3pt; color: #555; margin: 1mm 0 2mm; }
  .page { break-before: page; }
  /* Numbered down the left column first, then the next (on each page). */
  .cols { display: grid; grid-auto-flow: column; }
  .cols.c2 { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 7mm; }
  .cols.c3 { grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 5mm; }
  .cols.c4 { grid-template-columns: repeat(4, minmax(0, 1fr)); column-gap: 5mm; }
  .head { height: 23mm; overflow: hidden; }
  .h2 { height: 11.5mm; padding-top: 3mm; overflow: hidden; }
  .h2 h2 { margin: 0; }
  .intro.one { height: 6mm; margin: 0; white-space: nowrap; overflow: hidden; }
  .q { position: relative; display: flex; align-items: flex-end; gap: 2mm; height: 9mm; overflow: hidden; border-bottom: 0.25mm solid #bbb; break-inside: avoid; padding-bottom: 0.8mm; }
  .q .n { width: 6mm; color: #999; font-size: 7pt; text-align: right; flex: none; }
  .q .w { font-size: 12.5pt; flex: none; }
  .q .m { position: absolute; top: 0.3mm; left: 8mm; right: 0; font-size: 6.8pt; color: #777; text-align: right; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .q.fill { border-bottom: none; }
  .q .kana { font-size: 12pt; white-space: nowrap; }
  .q.kata .en { font-size: 8.2pt; color: #333; align-self: flex-start; padding-top: 0.4mm; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .q.cnt { gap: 1.5mm; }
  .q.cnt .w { font-size: 11.5pt; min-width: 14mm; white-space: nowrap; }
  .q.cnt .w small { font-family: 'Segoe UI', sans-serif; font-size: 6.5pt; color: #777; margin-left: 0.5mm; }
  .q .a { font-family: 'IPAPGothic', 'IPAGothic', 'Noto Sans CJK JP', sans-serif; font-size: 12.5pt; white-space: nowrap; margin-left: 2mm; }
  .q.cnt .a { font-size: 11pt; margin-left: 0; }
  .q .m.note { color: #555; }
  .t-long { color: #b3261e; font-weight: 700; text-decoration: underline; text-decoration-thickness: 0.3mm; text-underline-offset: 0.4mm; }
  .t-short { color: #1d5fb8; font-weight: 700; text-decoration: underline dotted; text-decoration-thickness: 0.3mm; text-underline-offset: 0.4mm; }
  .t-oo { color: #8a1a6b; font-weight: 700; text-decoration: underline double; }
  .t-small { color: #6a3fb0; font-weight: 700; }
  .t-tsu { color: #1f7a3a; font-weight: 700; background: #dff1e3; }
  .t-p, .t-voice { color: #c25b00; font-weight: 700; background: #fdebd6; }
  .t-dzu { color: #00796b; font-weight: 700; background: #d9f0ec; }
  .t-bar, .t-ka { color: #1f7a3a; font-weight: 700; }
</style></head><body>
${body(false)}
<div class="page"></div>
${body(true)}
</body></html>`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const htmlArg = process.argv.indexOf("--html");
  const browser = await chromium.launch();
  try {
    for (const level of LEVELS) {
      const html = sheetHtml(level);
      if (htmlArg !== -1) await writeFile(path.join(process.argv[htmlArg + 1], `spelling-practice-${level}.html`), html);
      const out = outFile(level);
      await mkdir(path.dirname(out), { recursive: true });
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: "load" });
      await page.pdf({
        path: out,
        format: "A4",
        printBackground: true,
        displayHeaderFooter: true,
        headerTemplate: `<div style="font-size:8px; width:100%; padding:0 10mm; color:#888;">${esc(title(level))}</div>`,
        footerTemplate: `<div style="font-size:8px; width:100%; padding:0 10mm; color:#888; display:flex; justify-content:flex-end;"><span class="pageNumber"></span>&nbsp;/&nbsp;<span class="totalPages"></span></div>`,
        margin: { top: "14mm", bottom: "12mm", left: "12mm", right: "12mm" },
      });
      await page.close();
      console.log(`-> ${path.relative(ROOT, out)}`);
    }
  } finally {
    await browser.close();
  }
}
