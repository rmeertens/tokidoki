#!/usr/bin/env node
// The printable tricky-spellings guide, N5 + N4:
// vocab-sheets/tokidoki-tricky-spellings-n5-n4.pdf.
//
// For the words you can say but not spell for sure: small ゃゅょ (しゅ or
// しゅう?), long vowels (こ / こう, せ / せい, the few おお words), small っ,
// は turning ぱ / ば (出発 しゅっぱつ, 三本 さんぼん), づ / ぢ, and
// katakana ー / ッ. Page 1 has the rules and the pairs that one beat tells
// apart, page 2 the numbers and counters (十 じゅう, じゅっぷん), page 3
// the kanji sorted by sound, long or short, then every N5 and N4 word with
// such a trap, its trap coloured and named (scripts/spelling_traps.mjs).
//
//   node scripts/render_spelling_guide.mjs [--html <file>]
//   node scripts/stamp_sheet_belts.mjs vocab-sheets
//
// Needs `playwright` (and Chromium) resolvable, like render_sheets_pdfs.mjs.
// --html also writes the print HTML, to look at it in a browser.
import { createRequire } from "node:module";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { trapWords, kanjiSounds, KINDS, LEVELS } from "./spelling_traps.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
export const OUT = path.join(ROOT, "vocab-sheets", "tokidoki-tricky-spellings-n5-n4.pdf");
const TITLE = "Tokidoki — Tricky Japanese spellings: N5 & N4 words";

const ruby = (s) =>
  s.replace(/([一-鿿々〆ヶ]+)\[([ぁ-ゖー・]+)\]/g, "<ruby>$1<rt>$2</rt></ruby>");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// ─── Word list ───────────────────────────────────────────────────────────────

// Which colour a kana gets when several traps cover it.
const PRIORITY = ["tsu", "p", "voice", "short", "long", "oo", "dzu", "small", "ka", "bar"];
const PLAIN = { が: "か", ぎ: "き", ぐ: "く", げ: "け", ご: "こ", ざ: "さ", じ: "し", ず: "す", ぜ: "せ", ぞ: "そ", だ: "た", ぢ: "ち", づ: "つ", で: "て", ど: "と", ば: "は", び: "ひ", ぶ: "ふ", べ: "へ", ぼ: "ほ", ぱ: "は", ぴ: "ひ", ぷ: "ふ", ぺ: "へ", ぽ: "ほ" };
const WRONG_OO = { お: "う", え: "い" };

// The reading with each trap coloured.
export function markedReading(w) {
  const chars = [...w.kana];
  const cls = chars.map(() => null);
  for (const t of w.traps) {
    for (let i = t.at; i < t.at + t.len; i++) {
      if (i < 0 || i >= chars.length) continue;
      if (!cls[i] || PRIORITY.indexOf(t.kind) < PRIORITY.indexOf(cls[i])) cls[i] = t.kind;
    }
  }
  let out = "";
  for (let i = 0; i < chars.length;) {
    let j = i;
    while (j < chars.length && cls[j] === cls[i]) j++;
    const text = esc(chars.slice(i, j).join(""));
    out += cls[i] ? `<span class="t-${cls[i]}">${text}</span>` : text;
    i = j;
  }
  return out;
}

// What to watch for, in words: "short きょ", "っ", "ぱ not は"…
export function trapNotes(w) {
  const chars = [...w.kana];
  const part = (t) => chars.slice(Math.max(0, t.at), t.at + t.len).join("");
  const covered = (t) => w.traps.some((u) => (u.kind === "long" || u.kind === "short") && u.at <= t.at && u.at + u.len >= t.at + t.len);
  const notes = [];
  for (const t of w.traps) {
    if (t.kind === "special") notes.push("special reading");
    else if (t.kind === "long") notes.push(`long ${part(t)}`);
    else if (t.kind === "short") notes.push(`short ${part(t)}`);
    else if (t.kind === "small" && !covered(t)) notes.push(`small ${chars[t.at + 1]}`);
    else if (t.kind === "tsu") notes.push(chars[t.at]);
    else if (t.kind === "p" || t.kind === "voice") notes.push(`${chars[t.at]} not ${PLAIN[chars[t.at]] || "?"}`);
    else if (t.kind === "oo") notes.push(`${part(t)} not ${part(t)[0]}${WRONG_OO[part(t)[1]]}`);
    else if (t.kind === "dzu") notes.push(`${chars[t.at]} not ${chars[t.at] === "づ" ? "ず" : "じ"}`);
    else if (t.kind === "ka") notes.push(`small ${chars[t.at + 1]}`);
  }
  if (w.traps.some((t) => t.kind === "bar")) notes.push("ー");
  // One "long" / "short" / "small" with all its parts: long こう, じょう.
  const out = [];
  for (const n of notes) {
    const [head, ...rest] = n.split(" ");
    const same = ["long", "short", "small"].includes(head) && out.find((o) => o.startsWith(head + " "));
    if (same) { if (!same.split(/[ ,]+/).includes(rest.join(" "))) out[out.indexOf(same)] = `${same}, ${rest.join(" ")}`; }
    else if (!out.includes(n)) out.push(n);
  }
  return out;
}

// The first sense or two of a meaning, short enough for one line.
function shortMeaning(m) {
  let s = m.split(";")[0].trim();
  const parts = s.split(/,\s*/);
  s = parts[0];
  if (parts[1] && (s + ", " + parts[1]).length <= 26) s += ", " + parts[1];
  return s.length > 34 ? s.slice(0, 32).replace(/\s+\S*$/, "") + "…" : s;
}

const GROUPS = [
  ["kanji", "Words with kanji"],
  ["whole", "Special readings (learn the whole word)"],
  ["hiragana", "Words in hiragana"],
  ["katakana", "Words in katakana"],
];

const wordRow = (w) => `<tr><td class="w">${esc(w.word)}</td><td class="r">${markedReading(w)}</td><td class="n">${trapNotes(w).map(esc).join(" · ")}</td><td class="m">${esc(shortMeaning(w.meaning))}</td></tr>`;

function levelLists(words) {
  return LEVELS.map((level) => {
    const mine = words.filter((w) => w.level === level);
    return `<section class="page">
<h2>${level} words: ${mine.length} to watch</h2>
${LEGEND}
${GROUPS.map(([src, title]) => {
  const list = mine.filter((w) => w.source === src).sort((a, b) => a.kana.localeCompare(b.kana, "ja"));
  if (!list.length) return "";
  return `<h3>${title} <span class="count">${list.length}</span></h3>
<div class="cols"><table class="words"><thead><tr><th>word</th><th>reading</th><th>watch</th><th>meaning</th></tr></thead><tbody>${list.map(wordRow).join("")}</tbody></table></div>`;
}).join("\n")}
</section>`;
  }).join("\n");
}

const LEGEND = `<p class="legend">
<span class="t-long">long ょう / こう / せい</span> written with う / い ·
<span class="t-short">short きょ / しょ</span> no う ·
<span class="t-oo">おお / とお</span> the few with お ·
<span class="t-small">small ゃ ゅ ょ</span> ·
<span class="t-tsu">small っ</span> ·
<span class="t-p">ぱ / ば / が</span> sound changed ·
<span class="t-dzu">づ / ぢ</span> ·
<span class="t-bar">ー</span> and <span class="t-ka">small ャ ィ</span> in katakana.
Cover the reading column to test yourself.</p>`;

// ─── Kanji by sound ──────────────────────────────────────────────────────────

const kanjiCell = (list) => list.map((e) => `<span class="k" title="${esc(e.kana)}"><b>${e.kanji}</b>${e.word === e.kanji ? "" : `<small>${esc(e.word)}</small>`}</span>`).join(" ");

function soundTables() {
  const { small, plain } = kanjiSounds();
  const rows1 = small.map((r) => `<tr><td class="s">${r.sound} / ${r.sound}う</td><td>${kanjiCell(r.short)}</td><td>${kanjiCell(r.long)}</td><td>${r.other.map((e) => `<span class="k"><b>${e.kanji}</b><small>${e.reading}</small></span>`).join(" ")}</td></tr>`);
  const long = (s) => s + ((("えけげせぜてでねへべぺめれ").includes(s)) ? "い" : "う");
  const rows2 = plain.map((r) => `<tr><td class="s">${r.sound} / ${long(r.sound)}</td><td>${kanjiCell(r.short)}</td><td>${kanjiCell(r.long)}</td></tr>`);
  return `<section class="page">
<h2>3 · Long or short? It belongs to the kanji</h2>
<p class="intro">A kanji keeps its length in every word: 出 is always しゅつ (出発 しゅっぱつ, 出席 しゅっせき, 輸出 ゆしゅつ), 週 always しゅう
(今週, 毎週, 来週). So learn it once per kanji. These are the kanji of the N5 and N4 words, by sound; each with a word it's in.</p>
<div class="two"><div>
<h3>With small ゃ ゅ ょ</h3>
<table class="snd"><thead><tr><th>sound</th><th>short (no う)</th><th>long (+ う)</th><th>other ending</th></tr></thead><tbody>${rows1.join("")}</tbody></table>
</div><div>
<h3>Without: o / u + う, e + い</h3>
<table class="snd"><thead><tr><th>sound</th><th>short</th><th>long (+ う / い)</th></tr></thead><tbody>${rows2.join("")}</tbody></table>
</div></div>
</section>`;
}

// ─── Numbers and counters ────────────────────────────────────────────────────

// The changed ones are bold.
const COUNTERS = [
  ["", "number", "分 minutes", "本 long things", "杯 cups", "匹 animals", "百 hundreds", "千 thousands", "階 floors", "個 things", "歳 years old", "冊 books"],
  ["1", "いち", "<b>いっぷん</b>", "<b>いっぽん</b>", "<b>いっぱい</b>", "<b>いっぴき</b>", "ひゃく", "せん", "<b>いっかい</b>", "<b>いっこ</b>", "<b>いっさい</b>", "<b>いっさつ</b>"],
  ["2", "に", "にふん", "にほん", "にはい", "にひき", "にひゃく", "にせん", "にかい", "にこ", "にさい", "にさつ"],
  ["3", "さん", "さん<b>ぷ</b>ん", "さん<b>ぼ</b>ん", "さん<b>ば</b>い", "さん<b>び</b>き", "さん<b>びゃ</b>く", "さん<b>ぜ</b>ん", "さん<b>が</b>い", "さんこ", "さんさい", "さんさつ"],
  ["4", "よん / し", "よん<b>ぷ</b>ん", "よんほん", "よんはい", "よんひき", "よんひゃく", "よんせん", "よんかい", "よんこ", "よんさい", "よんさつ"],
  ["5", "ご", "ごふん", "ごほん", "ごはい", "ごひき", "ごひゃく", "ごせん", "ごかい", "ごこ", "ごさい", "ごさつ"],
  ["6", "ろく", "<b>ろっぷん</b>", "<b>ろっぽん</b>", "<b>ろっぱい</b>", "<b>ろっぴき</b>", "<b>ろっぴゃく</b>", "ろくせん", "<b>ろっかい</b>", "<b>ろっこ</b>", "ろくさい", "ろくさつ"],
  ["7", "なな / しち", "ななふん", "ななほん", "ななはい", "ななひき", "ななひゃく", "ななせん", "ななかい", "ななこ", "ななさい", "ななさつ"],
  ["8", "はち", "<b>はっぷん</b>", "<b>はっぽん</b>", "<b>はっぱい</b>", "<b>はっぴき</b>", "<b>はっぴゃく</b>", "<b>はっせん</b>", "<b>はっかい</b>", "<b>はっこ</b>", "<b>はっさい</b>", "<b>はっさつ</b>"],
  ["9", "きゅう / く", "きゅうふん", "きゅうほん", "きゅうはい", "きゅうひき", "きゅうひゃく", "きゅうせん", "きゅうかい", "きゅうこ", "きゅうさい", "きゅうさつ"],
  ["10", "じゅう", "<b>じゅっぷん</b>", "<b>じゅっぽん</b>", "<b>じゅっぱい</b>", "<b>じゅっぴき</b>", "—", "—", "<b>じゅっかい</b>", "<b>じゅっこ</b>", "<b>じゅっさい</b>", "<b>じゅっさつ</b>"],
  ["?", "なん", "なん<b>ぷ</b>ん", "なん<b>ぼ</b>ん", "なん<b>ば</b>い", "なん<b>び</b>き", "なん<b>びゃ</b>く", "なん<b>ぜ</b>ん", "なん<b>が</b>い", "なんこ", "なんさい", "なんさつ"],
];
const SPECIAL = [
  ["", "つ things", "人 people", "日 date", "月 month", "時 o’clock"],
  ["1", "ひとつ", "<b>ひとり</b>", "<b>ついたち</b>", "いちがつ", "いちじ"],
  ["2", "ふたつ", "<b>ふたり</b>", "<b>ふつか</b>", "にがつ", "にじ"],
  ["3", "<b>みっつ</b>", "さんにん", "<b>みっか</b>", "さんがつ", "さんじ"],
  ["4", "<b>よっつ</b>", "<b>よにん</b>", "<b>よっか</b>", "<b>しがつ</b>", "<b>よじ</b>"],
  ["5", "いつつ", "ごにん", "<b>いつか</b>", "ごがつ", "ごじ"],
  ["6", "<b>むっつ</b>", "ろくにん", "<b>むいか</b>", "ろくがつ", "ろくじ"],
  ["7", "ななつ", "ななにん / しちにん", "<b>なのか</b>", "<b>しちがつ</b>", "<b>しちじ</b>"],
  ["8", "<b>やっつ</b>", "はちにん", "<b>ようか</b>", "はちがつ", "はちじ"],
  ["9", "ここのつ", "きゅうにん", "<b>ここのか</b>", "<b>くがつ</b>", "<b>くじ</b>"],
  ["10", "<b>とお</b>", "じゅうにん", "<b>とおか</b>", "じゅうがつ", "じゅうじ"],
  ["?", "いくつ", "なんにん", "なんにち", "なんがつ", "なんじ"],
];
const grid = (rows, cls) => `<table class="${cls}"><thead><tr>${rows[0].map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows
  .slice(1).map((r) => `<tr>${r.map((c, i) => `<td${i === 0 ? ' class="num"' : ""}>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

const numbersPage = `<section class="page">
<h2>2 · Numbers and counters</h2>
<p class="intro">Counting is where っ and ぱ / ば show up most. Bold: the forms that change. The pattern: 1, 6, 8 and 10 take
a small っ before k, s, t, p (and は-row sounds become ぱ); after 3 and なん a は-row sound often becomes ば or ぱ.</p>
<div class="box ten">
  <h4>Ten: 十 = じゅう — small ゅ and a long う</h4>
  <ul>
    <li>じゅう, never じゅ or じう. 十一 じゅういち, 二十 にじゅう, 十五日 じゅうごにち.</li>
    <li>Before a counter starting with k, s, t or p it becomes <b>じゅっ</b> (also written じっ): じゅっぷん, じゅっさい, じゅっこ, じゅっぽん.</li>
    <li>⚠ ${ruby("十分[じゅうぶん]")} “enough” vs ${ruby("十分[じゅっぷん]")} “ten minutes” — same kanji, one beat apart.</li>
    <li>Counting things it's <b>とお</b> (ten things), and the 10th of the month is <b>とおか</b> (十日): おお-style, with お.</li>
    <li>Nine, 九 <b>きゅう</b>, is small ゅ + う too (and く in くじ, くがつ). A hundred, 百 <b>ひゃく</b>, is short.</li>
  </ul>
</div>
${grid(COUNTERS, "count")}
<p class="small">回 (times) goes like 階 but stays さんかい, なんかい. No change at all: 枚 (flat things), 台 (machines), 円 (yen) — but 4 is
よえん, 4 o’clock よじ and 4 people よにん, never よん. 20 years old is <b>はたち</b>, the 20th <b>はつか</b>, 14th <b>じゅうよっか</b>, 24th <b>にじゅうよっか</b>.</p>
${grid(SPECIAL, "count special")}
</section>`;

// ─── Rules ───────────────────────────────────────────────────────────────────

const PAIRS = [
  ["おばさん", "aunt", "おば<b>あ</b>さん", "grandmother"],
  ["おじさん", "uncle", "おじ<b>い</b>さん", "grandfather"],
  ["びょういん 病院", "hospital", "び<b>よ</b>ういん 美容院", "beauty salon"],
  ["じゅう 十", "ten", "じ<b>ゆ</b>う 自由", "freedom"],
  ["きて 来て", "come", "き<b>っ</b>て 切手", "stamp"],
  ["とり 鳥", "bird", "と<b>お</b>り 通り", "street"],
  ["いえ 家", "house", "い<b>い</b>え", "no"],
  ["ここ", "here", "こ<b>う</b>こ<b>う</b> 高校", "high school"],
  ["ビル", "building", "ビ<b>ー</b>ル", "beer"],
  ["じゅうぶん 十分", "enough", "じゅ<b>っぷ</b>ん 十分", "ten minutes"],
];

const rulesPage = `<h1>Tricky spellings: N5 &amp; N4 words</h1>
<p class="intro">For the words you can say but can't spell for sure: is it しゅっぱつ or しゅうぱつ, きょねん or きょうねん, ベッド or ベット?
The rules on this page, the numbers on page 2, the kanji by sound on page 3, then every N5 and N4 word with such a trap, the trap coloured.
More at tokidoki.meertens.dev — the JLPT Questions page has kanji reading questions with exactly these sound-alike choices.</p>
<h2>1 · How to write what you hear</h2>
<div class="cols">
<div class="box"><h4>Small ゃ ゅ ょ: one beat, not two</h4>
<p>きゃ, しゅ, ちょ… are one beat. A big や ゆ よ is a beat of its own:</p>
<ul><li>${ruby("病院[びょういん]")} bi<b>yo</b>-u-i-n is 4 beats: <b>びょ</b>・う・い・ん</li>
<li>${ruby("美容院[びよういん]")} is 5: び・よ・う・い・ん</li></ul>
<p>Count the beats while you say the word: each beat is one kana (small ゃゅょ join the one before, っ and ー count as a beat).</p></div>

<div class="box"><h4>Short or long? Look at the kanji</h4>
<p>しゅ and しゅう sound close, but each kanji has its own: 出 しゅつ, 主 しゅ, 週 しゅう. 去 きょ (${ruby("去年[きょねん]")}) but 京 きょう
(${ruby("東京[とうきょう]")}). Learn it once with the kanji — the table on page 3 sorts them by sound.</p>
<p>No kanji? Listen for the length: a long sound takes the time of two beats — き<b>ょう</b> (2) vs き<b>ょ</b> (1).</p></div>

<div class="box"><h4>Long vowels: おう and えい</h4>
<ul><li>Long <b>ō</b> is written <b>おう</b>: こう, そう, とう, よう, しょう, きょう — ${ruby("学校[がっこう]")}, ${ruby("先週[せんしゅう]")}, ありがとう.</li>
<li>Long <b>ē</b> in kanji words is written <b>えい</b>, though said “ee”: ${ruby("先生[せんせい]")}, ${ruby("英語[えいご]")}, ${ruby("時計[とけい]")}, ${ruby("綺麗[きれい]")}.</li>
<li>Long <b>ū</b>: <b>うう</b> / <b>ゅう</b> — ${ruby("空気[くうき]")}, ${ruby("十[じゅう]")}, ${ruby("有名[ゆうめい]")}.</li>
<li>Long ā, ī: ああ, いい — おか<b>あ</b>さん, おに<b>い</b>さん, おば<b>あ</b>さん, い<b>い</b>え.</li></ul></div>

<div class="box"><h4>The few with おお (and ええ)</h4>
<p>A handful of native words (not kanji compounds), spelled with ほ or を in old kana, write long ō with お:
${ruby("大[おお]きい")}, ${ruby("多[おお]い")}, ${ruby("遠[とお]い")}, ${ruby("通[とお]る")}, ${ruby("十[とお]")}, ${ruby("氷[こおり]")}, ${ruby("大勢[おおぜい]")}. And ええ: ${ruby("お姉[ねえ]さん")}, ええ “yes”.</p>
<p>Japanese children learn them in one sentence: <span class="jp">${ruby("遠[とお]くの 大[おお]きな 氷[こおり]の 上[うえ]を 多[おお]くの 狼[おおかみ]が 十[とお]ずつ 通[とお]る")}</span> — “on the big ice far away, many wolves pass, ten at a time”.</p></div>

<div class="box"><h4>Small っ: a held beat</h4>
<p>っ is a short silent beat before k, s, t, p (and a few others): ${ruby("学校[がっこう]")} ga<b>kk</b>ō, ${ruby("切手[きって]")}, ${ruby("雑誌[ざっし]")}, ちょ<b>っ</b>と, も<b>っ</b>と.</p>
<p>It appears where a kanji ending in く, つ or ち meets the next one: 学 がく + 校 → がっこう, 一 いち + 緒 → いっしょ, 結 けつ + 婚 → けっこん, 日 にち + 記 → にっき.
Often, not always: ${ruby("学生[がくせい]")}, ${ruby("食事[しょくじ]")} keep their く.</p>
<p>Never before a vowel, n, m, r, y — and never at the start of a word.</p></div>

<div class="box"><h4>ぱ / ば after ん and っ, and voicing</h4>
<ul><li>A は-row kanji after っ becomes <b>ぱ</b>: ${ruby("出発[しゅっぱつ]")}, ${ruby("失敗[しっぱい]")}, ${ruby("一杯[いっぱい]")}; after ん often ぱ: ${ruby("散歩[さんぽ]")}, ${ruby("鉛筆[えんぴつ]")}, ${ruby("心配[しんぱい]")}, ${ruby("先輩[せんぱい]")}.</li>
<li>The second half of a word often gets voiced (か → が, た → だ, は → ば): ${ruby("手紙[てがみ]")}, ${ruby("本棚[ほんだな]")}, ${ruby("友達[ともだち]")}, ${ruby("時々[ときどき]")}, ${ruby("言葉[ことば]")}.</li></ul></div>

<div class="box"><h4>ず or づ, じ or ぢ?</h4>
<p>Almost always <b>ず</b> and <b>じ</b>. づ / ぢ only when a つ / ち sound gets voiced: ${ruby("続[つづ]く")} (つ + つ), ${ruby("片付[かたづ]ける")} (付ける つける),
${ruby("鼻血[はなぢ]")} (血 ち), ${ruby("縮[ちぢ]む")}. ${ruby("地図[ちず]")} and ${ruby("少[すこ]しずつ")} use ず.</p></div>

<div class="box"><h4>Katakana: ー and ッ</h4>
<p>Long vowels are a bar, <b>ー</b>: コーヒー (not コオヒイ), ノート, スーパー. っ is ッ: ベッド (bed), コップ, ポケット, マッチ.
English double letters don't always mean ッ: テニス, ボール, ドア — listen for the held beat.
Small ャ ュ ョ and ァ ィ ェ ォ spell sounds Japanese lacks: シャツ, パーティー, フォーク, チェック.</p></div>

<div class="box"><h4>Written は, said “wa”</h4>
<p>The particles は, へ, を are said wa, e, o, and so are the endings of こんにち<b>は</b>, こんばん<b>は</b> (they were particles once).</p></div>

<div class="box pairs"><h4>One beat makes another word</h4>
<table>${PAIRS.map(([a, ae, b, be]) => `<tr><td class="jp">${a}</td><td class="en">${ae}</td><td class="jp">${b}</td><td class="en">${be}</td></tr>`).join("")}</table></div>
</div>`;

// ─── Page ────────────────────────────────────────────────────────────────────

export function guideHtml() {
  const words = trapWords();
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><title>${TITLE}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  @page { size: A4; }
  body { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; color: #1a1a1a; font-size: 8.4pt; line-height: 1.38; }
  .jp, ruby, .w, .r, .snd td, .count td, .pairs .jp { font-family: 'IPAPGothic', 'IPAGothic', 'Noto Sans CJK JP', sans-serif; }
  rt { font-size: 52%; color: #555; }
  b { color: #b3261e; font-weight: 700; }
  h1 { font-size: 16pt; }
  h2 { font-size: 11.5pt; margin: 3mm 0 2mm; padding: 1mm 2mm; background: #f3ece0; border-left: 1.2mm solid #b3261e; break-after: avoid; }
  h3 { font-size: 9.5pt; margin: 2.5mm 0 1mm; break-after: avoid; }
  h3 .count { font-weight: 400; color: #888; font-size: 8pt; }
  .intro { font-size: 8.4pt; color: #555; margin: 1mm 0 2.5mm; }
  .cols { column-count: 2; column-gap: 6mm; }
  .box { break-inside: avoid; border: 0.35mm solid #d8cfbf; border-radius: 1.5mm; padding: 1.8mm 2.5mm; margin-bottom: 2.6mm; background: #fcfaf6; }
  .box h4 { font-size: 9.3pt; margin-bottom: 0.8mm; }
  .box p { margin: 0.6mm 0; }
  .box ul { margin-left: 4mm; }
  .box li { margin: 0.4mm 0; }
  .pairs table { width: 100%; border-collapse: collapse; }
  .pairs td { padding: 0.4mm 1mm; border-bottom: 0.2mm solid #e5e0d6; }
  .pairs .en { color: #555; font-size: 7.6pt; }
  .page { break-before: page; }
  .two { display: flex; gap: 5mm; align-items: flex-start; }
  .two > div { flex: 1 1 0; min-width: 0; }
  .small { font-size: 7.6pt; color: #555; margin: 1.5mm 0; }
  .ten { margin-top: 1mm; }
  table.count { width: 100%; border-collapse: collapse; font-size: 7.6pt; margin: 1.5mm 0; }
  table.count th { font-size: 6.9pt; color: #555; text-align: left; padding: 0.6mm 0.8mm; border-bottom: 0.35mm solid #bbb; font-weight: 600; }
  table.count td { padding: 0.9mm 0.8mm; border-bottom: 0.2mm solid #e5e0d6; white-space: nowrap; }
  table.count td.num { color: #888; font-family: 'Segoe UI', sans-serif; }
  table.count.special { width: 75%; }
  table.snd { width: 100%; border-collapse: collapse; font-size: 7.8pt; }
  table.snd th { font-size: 7pt; color: #555; text-align: left; padding: 0.5mm 0.8mm; border-bottom: 0.35mm solid #bbb; font-family: 'Segoe UI', sans-serif; }
  table.snd td { padding: 0.7mm 0.8mm; border-bottom: 0.2mm solid #e5e0d6; vertical-align: top; }
  table.snd td.s { white-space: nowrap; font-weight: 700; }
  table.snd tr { break-inside: avoid; }
  .k { display: inline-block; margin: 0 1.2mm 0.3mm 0; white-space: nowrap; }
  .k b { color: #1a1a1a; font-size: 9pt; }
  .k small { font-size: 6.4pt; color: #777; margin-left: 0.4mm; }
  table.words { width: 100%; border-collapse: collapse; font-size: 7.6pt; }
  table.words th { font-size: 6.8pt; color: #666; text-align: left; padding: 0.4mm 0.8mm; border-bottom: 0.35mm solid #bbb; font-weight: 600; }
  table.words td { padding: 0.55mm 0.8mm; border-bottom: 0.2mm solid #ece7dd; vertical-align: baseline; }
  table.words tr { break-inside: avoid; }
  table.words { table-layout: fixed; }
  table.words th:nth-child(1) { width: 19%; } table.words th:nth-child(2) { width: 23%; }
  table.words th:nth-child(3) { width: 27%; } table.words th:nth-child(4) { width: 31%; }
  table.words .w { font-size: 8.6pt; white-space: nowrap; }
  table.words .r { font-size: 8.6pt; white-space: nowrap; }
  table.words .n { font-size: 6.6pt; color: #444; }
  table.words .m { font-size: 6.6pt; color: #666; }
  .legend { font-size: 7.3pt; color: #444; margin-bottom: 1.5mm; line-height: 1.6; }
  .legend span { padding: 0 0.6mm; border-radius: 0.6mm; }
  .t-long { color: #b3261e; font-weight: 700; text-decoration: underline; text-decoration-thickness: 0.35mm; text-underline-offset: 0.5mm; }
  .t-short { color: #1d5fb8; font-weight: 700; text-decoration: underline dotted; text-decoration-thickness: 0.35mm; text-underline-offset: 0.5mm; }
  .t-oo { color: #8a1a6b; font-weight: 700; text-decoration: underline double; }
  .t-small { color: #6a3fb0; font-weight: 700; }
  .t-tsu { color: #1f7a3a; font-weight: 700; background: #dff1e3; }
  .t-p, .t-voice { color: #c25b00; font-weight: 700; background: #fdebd6; }
  .t-dzu { color: #00796b; font-weight: 700; background: #d9f0ec; }
  .t-bar, .t-ka { color: #1f7a3a; font-weight: 700; }
</style></head><body>
${rulesPage}
${numbersPage}
${soundTables()}
${levelLists(words)}
</body></html>`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const html = guideHtml();
  const htmlArg = process.argv.indexOf("--html");
  if (htmlArg !== -1) await writeFile(process.argv[htmlArg + 1], html);
  await mkdir(path.dirname(OUT), { recursive: true });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });
    await page.pdf({
      path: OUT,
      format: "A4",
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: `<div style="font-size:8px; width:100%; padding:0 10mm; color:#888;">${TITLE}</div>`,
      footerTemplate: `<div style="font-size:8px; width:100%; padding:0 10mm; color:#888; display:flex; justify-content:flex-end;"><span class="pageNumber"></span>&nbsp;/&nbsp;<span class="totalPages"></span></div>`,
      margin: { top: "14mm", bottom: "12mm", left: "12mm", right: "12mm" },
    });
    console.log(`-> ${path.relative(ROOT, OUT)}`);
  } finally {
    await browser.close();
  }
}
