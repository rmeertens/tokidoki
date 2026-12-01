#!/usr/bin/env node
// Practice sheets for the tricky-spellings guide, one per level:
// vocab-sheets/tokidoki-tricky-spellings-practice-n5.pdf (and n4).
//
// The same words as the guide (scripts/spelling_traps.mjs), as exercises
// to fill in by hand, in a fixed shuffled order:
//   A. every word with kanji: write its reading in hiragana;
//   B. the hiragana and katakana words: fill in the missing kana — each
//      trap (っ, ー, small ゃ / ャ, the う of a long vowel) is a blank of
//      the same width, so the blank doesn't tell how much goes in;
//   C. numbers with a counter (6本, 10分, 300, 4人): write how they're read.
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

// ─── Fill in the missing kana ────────────────────────────────────────────────

// The kana a hiragana / katakana word's traps hide: っ / ッ, ー, the small
// ゃ / ャ, the う / い / お of a long vowel, づ.
function hiddenAt(w) {
  const hide = new Set();
  for (const t of w.traps) {
    if (t.kind === "tsu" || t.kind === "dzu" || t.kind === "p" || t.kind === "voice") hide.add(t.at);
    else if (t.kind === "bar" || t.kind === "ka" || t.kind === "small" || t.kind === "oo") hide.add(t.at + 1);
    else if (t.kind === "long") hide.add(t.at + t.len - 1);
  }
  return hide;
}

// The word with each run of hidden kana as one blank: ち（　）と for ちょっと.
// Also the hidden runs, the answers.
export function gapped(w) {
  const chars = [...w.kana];
  const hide = hiddenAt(w);
  let text = "";
  const gaps = [];
  for (let i = 0; i < chars.length;) {
    if (!hide.has(i)) { text += chars[i++]; continue; }
    let j = i;
    while (hide.has(j)) j++;
    gaps.push(chars.slice(i, j).join(""));
    text += "\u0000";
    i = j;
  }
  return { text, gaps };
}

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
  const b = shuffled(words.filter((w) => w.source === "hiragana" || w.source === "katakana"), key, level + "B");
  // Counters: mostly the forms that change (bold in the guide's tables),
  // a few that don't.
  const all = shuffled(counterItems(), (x) => x[0], level + "C");
  const changed = all.filter((x) => x[2]);
  const same = all.filter((x) => !x[2]);
  const c = shuffled([...changed.slice(0, COUNT_ITEMS - 9), ...same.slice(0, 9)], (x) => x[0], level + "C2");
  return { level, a, b, c };
}

const blank = `<span class="gap"></span>`;

// Hints for words written alike: 十 is じゅう as a number, とお counting things.
const HINTS = { "十|じゅう": "Ten (the number)", "十|とお": "Ten (things: ひとつ, ふたつ…)" };
export const hint = (w) => HINTS[w.word + "|" + w.kana] || shortMeaning(w.meaning);

export function sheetHtml(level) {
  const { a, b, c } = levelSheet(level);
  let n = 0;
  const numA = a.map((w) => ({ n: ++n, w }));
  const numB = b.map((w) => ({ n: ++n, w, g: gapped(w) }));
  const numC = c.map(([shown, reading]) => ({ n: ++n, shown, reading }));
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
  .grid { display: grid; grid-template-columns: 1fr 1fr; column-gap: 7mm; }
  .grid.three { grid-template-columns: 1fr 1fr 1fr; column-gap: 5mm; }
  .q { position: relative; display: flex; align-items: flex-end; gap: 2mm; height: 10.2mm; border-bottom: 0.25mm solid #bbb; break-inside: avoid; padding-bottom: 0.8mm; }
  .q .n { width: 6mm; color: #999; font-size: 7pt; text-align: right; flex: none; }
  .q .w { font-size: 12.5pt; flex: none; }
  .q .m { position: absolute; top: 0.3mm; left: 8mm; right: 0; font-size: 6.8pt; color: #777; text-align: right; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .q.fill { border-bottom: none; height: 10.2mm; }
  .q .kana { font-size: 12pt; white-space: nowrap; }
  .gap { display: inline-block; width: 7.5mm; height: 6.2mm; border: 0.3mm solid #888; border-radius: 0.8mm; vertical-align: -1.2mm; margin: 0 0.6mm; background: #fff; }
  .q.cnt .w { font-size: 12pt; min-width: 22mm; }
  .ans { display: grid; grid-template-columns: 1fr 1fr 1fr; column-gap: 4mm; font-size: 7.6pt; }
  .ans div { padding: 0.45mm 0; border-bottom: 0.2mm solid #ece7dd; break-inside: avoid; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ans .n { color: #999; display: inline-block; width: 6mm; text-align: right; margin-right: 1mm; font-size: 6.8pt; }
  .ans .w { font-size: 8.4pt; }
  .ans .r { font-size: 8.4pt; margin: 0 1mm; }
  .ans .note { color: #666; font-size: 6.5pt; }
  .t-long { color: #b3261e; font-weight: 700; text-decoration: underline; text-decoration-thickness: 0.3mm; text-underline-offset: 0.4mm; }
  .t-short { color: #1d5fb8; font-weight: 700; text-decoration: underline dotted; text-decoration-thickness: 0.3mm; text-underline-offset: 0.4mm; }
  .t-oo { color: #8a1a6b; font-weight: 700; text-decoration: underline double; }
  .t-small { color: #6a3fb0; font-weight: 700; }
  .t-tsu { color: #1f7a3a; font-weight: 700; background: #dff1e3; }
  .t-p, .t-voice { color: #c25b00; font-weight: 700; background: #fdebd6; }
  .t-dzu { color: #00796b; font-weight: 700; background: #d9f0ec; }
  .t-bar, .t-ka { color: #1f7a3a; font-weight: 700; }
</style></head><body>
<h1>Tricky spellings: ${level} practice</h1>
<p class="intro">Every ${level} word that's easy to say and hard to spell — small ゃ ゅ ょ, long vowels (おう, えい, the few おお), small っ, ぱ / ば —
in a mixed-up order. Write without looking, then check with the answers on the last pages; each answer says what to watch.
The rules are in the guide, tokidoki-tricky-spellings-n5-n4.pdf (tokidoki.meertens.dev, Printables).</p>

<h2>A · Write the reading in hiragana (${numA.length})</h2>
<div class="grid">${numA.map(({ n, w }) => `<div class="q"><span class="n">${n}</span><span class="w">${esc(w.word)}</span><span class="m">${esc(hint(w))}</span></div>`).join("")}</div>

<h2>B · Fill in the missing kana (${numB.length})</h2>
<p class="intro">Each box hides one or two kana: っ / ッ, ー, a small ゃ ゅ ょ, or the second half of a long vowel.</p>
<div class="grid three">${numB.map(({ n, w, g }) => `<div class="q fill"><span class="n">${n}</span><span class="kana">${esc(g.text).split("\u0000").join(blank)}</span><span class="m">${esc(shortMeaning(w.meaning))}</span></div>`).join("")}</div>

<h2 class="page">C · How do you read these? (${numC.length})</h2>
<p class="intro">Numbers with a counter: 1, 6, 8, 10 often take っ, 3 and 何 often ば / ぱ, and 4, 7, 9 have their own forms.</p>
<div class="grid three">${numC.map(({ n, shown }) => `<div class="q cnt"><span class="n">${n}</span><span class="w">${esc(shown)}</span></div>`).join("")}</div>

<h2 class="page">Answers</h2>
<div class="ans">
${numA.map(({ n, w }) => `<div><span class="n">${n}</span><span class="w">${esc(w.word)}</span><span class="r">${markedReading(w)}</span><span class="note">${trapNotes(w).map(esc).join(" · ")}</span></div>`).join("")}
${numB.map(({ n, w, g }) => `<div><span class="n">${n}</span><span class="r">${markedReading(w)}</span><span class="note">${g.gaps.map(esc).join(" · ")}</span></div>`).join("")}
${numC.map(({ n, shown, reading }) => `<div><span class="n">${n}</span><span class="w">${esc(shown)}</span><span class="r">${esc(reading)}</span></div>`).join("")}
</div>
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
