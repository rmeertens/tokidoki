# Tokidoki

## Git workflow

- Always push finished work straight to `main` — no need to ask first, and
  no pull request unless one is asked for. Run the tests (`node test_*.js`)
  before pushing.

## SEO and analytics

- Every page's `<head>` carries the Google tag (G-0TTFWCZ1B1), a unique
  title and description, canonical + `og:url`, the shared share image
  (`og-image.png`, 1200×630, `summary_large_image`), and the favicon links.
  Copy the head of an existing page when adding one, and add it to
  `sitemap.xml` (the generated pages are added by their scripts).
- The header's site name is a `<span>`; each page's one `<h1>` is the first
  heading in its `#seo-content` section.
- Titles start with the words people search for ("Japanese verb conjugation
  practice", "JLPT reading practice", "similar kanji", "wa vs ga"), stay
  under about 60 characters, and the og / twitter titles and descriptions
  and the JSON-LD `name` / `description` repeat them. On the hub and the
  practice pages `#seo-content` is the quiet `page-about` note under the
  app, not hidden (on the hub, the list of exercises is folded in a
  `<details>`).

## Login, sync and statistics

- Optional login (`sync.js`) keeps every `tokidoki_` / `tokidoki-`
  localStorage key in one Firestore document per user, `users/{uid}`.
  `sync-merge.js` merges it with this device's copy (rules per key) and
  defines the document layout: `data: 2` (the format; a number so old cached
  `sync.js` versions fail before writing), `rev`, `k` (plain keys), `s` (the
  SRS store, compacted and spread over 256 hash buckets), `l` (review log by
  month). It's built to be cheap: a sync reads only `data`/`rev` and
  downloads the rest only if another device wrote since, then writes just
  the fields that changed, with an `updateTime` precondition. It uses
  Firestore's REST API with the login's ID token — no Firestore SDK.
- Changing the layout means a new `data` number and converting the old one
  in `run()` (as format 1 is). Add a merge rule in `sync-merge.js` for any
  new key that two devices can both add to (counts, collections).
- The account dialog's statistics come from `progress-stats.js`. Every
  graded flashcard is recorded there (`ProgressStats.record`, called via
  `logReview()` in `app.js`; undo calls `unrecord`) into
  `tokidoki_daylog` and `tokidoki_review_totals`. New study modes that grade
  SRS cards should call `logReview()` too, and new card id prefixes go in
  `KINDS`. `test_sync.js` and `test_progress_stats.js` cover both.

- Logged-in users can save their own Claude API key in the account dialog
  (`tokidoki_claude_key`, so it syncs with the account; logging out removes
  it from the device). `claude-feedback.js` uses it for feedback on
  Conversation starters answers, calling the Claude API from the browser
  with the official SDK, vendored as one bundle in
  `vendor/anthropic-sdk.mjs` (version and build command at its top; loaded
  only when needed). The reply streams, and the panel fills in as it
  arrives (`partialJSON` reads the unfinished JSON). `test_claude_feedback.js`
  covers the request, the streamed and the final reply.
- The Text analysis page (`text-analysis.html`, `text-analysis.js`) uses the
  same key: Claude splits a pasted text into sentences and words (furigana,
  meaning, grammar per sentence), shown like a News story. It sends its own
  request through `ClaudeFeedback.stream`; without a key the page only
  explains how to add one. Every finished analysis is also saved, with its
  text, in a "Saved texts" list (open, rename, delete),
  `text-analysis-library`, outside the synced names: analyses are too big
  for the one sync document. Logged in, each saved text is instead its own
  Firestore document, `users/{uid}/texts/{id}` (allowed in
  `firestore.rules`), synced only when the list's Sync button is pressed, through
  `window.TokidokiAccount` from `sync.js`: it lists only each document's `u`
  (last change), moves just what's newer, and keeps the ids both sides
  agreed on (`tokidoki_sync_texts`) so deletes carry over.
  `test_text_analysis.js` covers it.

## iOS app

- `ios/` holds a native SwiftUI app (kana, word flashcards, phrases); see
  `ios/README.md`. Its data, `ios/Tokidoki/Data/*.json`, is written from
  `kana.js`, `vocabulary-data.js`, `phrases-data.js` and
  `tourist-phrases-data.js` by `node scripts/build_ios_data.mjs`: re-run it
  after changing any of them (`test_ios.js` fails while it's stale). The
  app's logic is in `ios/Tokidoki/Core` (Foundation only), checked by
  `ios/Tests/main.swift`, which runs without Xcode (command at its top).

## Generated pages

- The landing pages (verb chart, て-form chart + quiz, は vs が, listening sampler and the big
  grammar cheatsheet, `grammar-cheatsheet.html`) are written by
  `node scripts/render_landing_pages.mjs`. The cheatsheet's points are
  hand-written in `scripts/grammar_cheatsheet_data.mjs` (format at its top:
  one line of meaning + rule, then more, examples with furigana, and
  exceptions; where a rule lists several forms, at least two examples of
  each, tagged with the form in the English); `landing.js` adds its search (Japanese, English or romaji via
  `romaji.js`: "nara" finds 〜なら; pattern matches first, then summaries,
  then any mention), level filter and "Open all". `@{pattern}` in the
  data links to another point.
  `test_landing.js` fails if the pages are stale.
- The Phrases category pages, `phrases-<id>.html`, are written by
  `node scripts/render_phrase_pages.mjs` from `phrases.html` (head, nav,
  scripts) and the phrase data. After changing any of those — including the
  nav on every page — re-run it rather than editing the pages by hand.
- The words and grammar shown when you tap a phrase or story line come from
  `phrases-words.js`, built by `node scripts/tokenize_phrases.mjs` (needs
  `npm install --no-save kuromoji` first). Re-run it after changing
  `phrases-data.js` or `phrases-stories.js`; missing words go in
  `scripts/phrase_extra_words.json`. `test_phrases.js` fails if it's stale.
- The News pages are written by `node scripts/render_news_pages.mjs` from
  `news.html` (head, nav, scripts) and `news-data.js` / `news-words.js` /
  `news-audio.js`; re-run it after changing any of them (it also updates the
  sitemap). Each story page, `news-<id>.html`, carries only its own story,
  words and recording times inline (`<script id="news-page-data">`), and the
  browser never loads the three data files, so pages don't grow with the
  archive. `news.html` lists the last 7 days, and each week (Monday to
  Sunday) has a page, `news-week-<monday>.html`, which stops changing once
  its week is over. A day's news rewrites only `news.html`, this week's
  page, the new stories and the story before them. Their words and grammar
  come from `news-words.js`, built by
  `node scripts/tokenize_news.mjs` (kuromoji, as above); missing words go in
  `scripts/news_extra_words.json`. Names are coloured on story pages
  (`NEWS_WORDS.names`: person / place / org) from the hand-checked lists in
  `scripts/news_names.json`; F / E / N toggle furigana, English and the
  name colours. After the story come three comprehension questions
  (`quiz` in `news-data.js`, rendered by `news.js`), which every story
  must have. `test_news.js` fails if either is stale.

- The words and grammar shown under an answered Sentences card come from
  `sentences-words.js`, built by `node scripts/tokenize_sentences.mjs`
  (kuromoji, as above) from `sentences-data.js`. Re-run it after changing a
  sentence; missing words go in `scripts/sentence_extra_words.json`, and
  grammar the shared rules miss goes in `SENTENCE_RULES` there.
  A meaning there is shared by every sentence with that word, so give
  several-sense words (かける, つける) the senses the sentences use, and
  words kuromoji links to the wrong entry (降[ふ]りそう → 降りる) go in
  `FIXES` in the script. `test_sentences.js` fails if it's stale.
- The English of an English → Japanese card has hover hints (`en-hover.js`).
  On the Sentences page they come from that sentence's words in
  `sentences-words.js`, so "park" in "don't park a car" is the answer's
  止める, not 公園; an English word for a sense the meanings don't give goes
  in `SENSES` there, used only when the answer has that word.
  `test_en_hover.js` holds such cases.
- Words in the Listening script can be tapped for their meaning (a panel
  like Story Fill-in's, with ＋ flashcards). They come from
  `listening-words.js`, built by `node scripts/tokenize_listening.mjs`
  (kuromoji, as above) from `listening-data*.js`; `listening.js` loads it
  only once a script is shown. Each line is keyed by the hash of its
  markup (`Listening.lineKey`). Re-run it after changing a question; missing
  words go in `scripts/listening_extra_words.json`, numbers with a counter
  (四十五分, 千五百円, 何番線) are glossed by the script, and words kuromoji
  links to the wrong entry (行った → 行う) go in `FIXES` there.
  `test_listening.js` fails if it's stale.
- The Sentences page shows its sentences in chunks by JLPT level and grammar
  point, `sentence-chunks.js`, built by `node scripts/build_sentence_chunks.mjs`
  from the grammar in `sentences-words.js` (each sentence goes with the
  hardest grammar it uses; re-run after `tokenize_sentences.mjs`). The
  printable worksheets follow the same chunks: `node scripts/extract_sentence_data.mjs`
  (also rewrites the list on `kanji.html`), then `render_sentence_html.py` and
  `render_sheets_pdfs.mjs` / `stamp_sheet_belts.mjs`.
- The particles & verbs guide (`grammar-sheets/tokidoki-grammar-guide.pdf`,
  four A4 pages, linked from `kanji.html`) is hand-written in
  `scripts/render_grammar_guide.mjs` (`漢字[かんじ]` becomes furigana; pages 3
  and 4 place their boxes in fixed left / right columns, so check it still
  fits on four pages after an edit). Re-run it, then
  `node scripts/stamp_sheet_belts.mjs grammar-sheets` (needs
  `npm install --no-save pdf-lib`).
- Its practice sheets, `grammar-sheets/tokidoki-grammar-practice-n5.pdf`
  (n4, n3): 150 questions each — particles (four choices), verb forms to
  write, and verb groups (N5) or が / を with the verb pairs (N4, N3) — then
  the answers, each with why, on the last pages. The questions come from the
  site's data in `scripts/grammar_practice_questions.mjs` (only particle
  questions whose wrong choices were checked; more N3 ones in `EXTRA`; the
  explanations of verb forms come from the rules in `formWhy`), fixed by a
  seed; `node scripts/render_grammar_practice.mjs`, then stamp as above.
  `test_grammar_practice.js` checks them.

- JLPT-style vocabulary questions, N5 / N4 / N3, from the GTK example
  sentences (`guess-words-data.js`) via `scripts/vocab_questions.mjs`:
  kanji reading (underlined word → write the reading; six parts of 50
  words per level, `-part2…6`) and writing (word in
  hiragana → write the kanji), both without choices; fill in the blank (four
  words of the same kind and level, from other topics, conjugated to the
  sentence's form); and similar meaning, hand-written in
  `similar-meaning-data.js`. Automatic wrong choices can fit too, so only
  the fill-in questions listed in `scripts/vocab_fill_reviewed.json` (checked
  by hand: only the answer fits) are used; `node scripts/build_vocab_fill.mjs`
  writes them to `vocab-fill-data.js`. On screen there are also kanji
  reading (pick the underlined kanji's reading, out of other words of the
  same kind in the same form, 楽しかった: うれしかった · いそがしかった, or,
  harder, out of sound-alikes) and kanji writing (表記:
  the word underlined in hiragana, pick its kanji out of look-alikes, the
  exam's two-by-two 映画 · 央画 · 映面 · 央面), `vocab-kanji-data.js`, built by
  `node scripts/build_vocab_kanji.mjs` (needs
  `npm install --no-save kuromoji kanji`; only the `kanji` package's data
  files are read: Kanjium look-alikes, KanjiVG parts) from the same
  sentences. Wrong readings change a sound learners mix up (voicing, long
  vowels and っ in on'yomi) or use another reading of the kanji; a wrong
  choice is never a real spelling / reading of the word (word lists,
  kuromoji). Fix a poor look-alike in `SIMPLE_LIKE` there. The JLPT Questions page
  (`vocab-questions.html`, `vocab-questions.js`, scores in
  `tokidoki_vocab_questions`) practises fill-in and similar meaning on
  screen; every question is also an SRS card (`vq:<set>:<question>`, graded
  Again / Good through `window.TokidokiSRS`), and rounds start with the due ones. The PDFs (answers on the last page): `node scripts/render_vocab_sheets.mjs <build>`,
  then `render_sheets_pdfs.mjs <build>/kanji kanji-sheets` and
  `<build>/vocab vocab-sheets`, then `stamp_sheet_belts.mjs`.
  `test_vocab_questions.js` covers all of it.
- The Words by Kanji page has a reading quiz (`words-by-kanji-quiz.js`):
  the same kanji-reading questions from `vocab-kanji-data.js` (sound-alikes,
  or other words' readings where there are none; hiragana choices only),
  loaded only once the page is up. It quizzes the words with a kanji shown
  in the grid (none harder than the hardest level ticked), or one kanji's
  words from its list; it follows app.js's grid and list through
  MutationObservers, so app.js doesn't know about it. No SRS grading.
  `test_words_by_kanji_quiz.js` covers it.

- The tricky-spellings guide, `vocab-sheets/tokidoki-tricky-spellings-n5-n4.pdf`
  (linked from `kanji.html`): rules for small ゃゅょ, long vowels (おう / えい
  and the おお words), っ, ぱ / ば, づ / ぢ and katakana ー / ッ, the
  numbers and counters (hand-written in `scripts/render_spelling_guide.mjs`),
  the N5 / N4 kanji by sound, short or long, and every N5 and N4 word with
  such a trap. The traps are found by `scripts/spelling_traps.mjs`, kanji by
  kanji from `guess-words-data.js`'s split (long / short only in on'yomi, a
  sound change only where the kanji is usually read otherwise); words it
  doesn't split are read whole. `node scripts/render_spelling_guide.mjs`, then
  `node scripts/stamp_sheet_belts.mjs vocab-sheets`; `test_spelling_guide.js`
  holds words with what their "watch" column must say. The same words are
  practice sheets, `tokidoki-tricky-spellings-practice-n5.pdf` (n4), by
  `node scripts/render_spelling_practice.mjs` (stamp as above): write the
  reading of the kanji words, write the hiragana and the katakana words
  from their English alone (no boxes: where the っ / ー / う goes is the
  question; `KANA_HINTS` where the list's English would be unclear, shared
  by two words or spell the word out; other accepted spellings in `ALTS`), read 45
  counters from the guide's tables, in a
  seeded order, numbered down each column, then the answers laid out exactly
  like the questions (each in its question's place; the script splits the
  pages itself, with fixed row heights, so both halves break alike). Words
  written alike get a hint in `HINTS`.
  The Misc page has the same questions as a quiz, "Tricky spellings" with
  N5 / N4 tabs (`spelling-n5`, `spelling-n4` in `misc.js`), from
  `spelling-data.js`, written by `node scripts/build_spelling_data.mjs`:
  re-run it after changing the traps or the sheets (`test_spelling_guide.js`
  fails while it's stale). Every Misc quiz checks answers on Enter unless
  "Check answers on Enter" is switched off (`settings.enterCheck`, then an
  answer counts the moment it's right): counting while typing would give the
  length away, and a wrong fill answer is marked at once, crossed out next to
  the right one. With "Type wrong answers again" on, that wrong answer's box
  stays open under the right one until you type it right; any answer can be
  clicked to type it again, during the quiz or after.

- JLPT Reading (`jlpt-reading.html`, `jlpt-reading.js`, scores in
  `tokidoki_jlpt_reading`) practises the reading section's practical texts,
  N5 to N2: 内容理解（短文） — a notice, email, memo or invitation with one
  question (what must someone do, what is the writer's point) — and
  情報検索 — a flyer, price list or rules with one or two questions (which
  option fits this person). The texts are our own, in
  `jlpt-reading-data.js` (markup at its top: `{漢字|かな}` furigana on every
  kanji, `«n|…»` around what question n's answer rests on, highlighted
  once answered), at the official lengths per level (short ~80 / 100–200 /
  150–200 / ~200 characters, information ~250 / 400 / 600 / 700); N5 texts
  are spaced between phrases, as on the N5 paper. Every question has four
  choices (answer first), English, and an explanation of why the others
  are wrong. Once a text's questions are answered, every word can be tapped
  (a bottom-sheet panel like Story Fill-in's, with ＋ flashcards) and the text
  read "sentence by sentence": each sentence numbered, with its English and
  grammar (hover a grammar point to light up its words). The sentences are
  cut by `splitSentences` (at 。！？) and each English line by `enSentences`,
  so every line of `en` must have as many sentences as its Japanese line
  (the test checks). The words and grammar are in `jlpt-reading-words.js`
  (loaded only once a text is answered), built by
  `node scripts/tokenize_jlpt_reading.mjs` (kuromoji, as above) from the
  pieces `segments()` cuts each text into, keyed by `segKey`; re-run it after
  changing a text. Missing words go in `scripts/jlpt_reading_extra_words.json`
  (`--misses` lists them); numbers with a counter (500円, 9時, 第2) are
  glossed by the script, a lone weekday kanji （金） / {土|ど} by its furigana
  (`READING_FIXES`), and notice grammar (ただし, なお, 〜場合は, お〜ください,
  つきましては…) comes from `READING_RULES` there. `test_jlpt_reading.js`
  checks the furigana, lengths, marks, the words file and the page.

## Chunks, not textbook chapters

- Verbs, adjectives, sentences, Build Your Own and Bunkei are grouped in
  themed chunks by JLPT level (N5 / N4 / N3), never by a textbook's
  chapters, but still in teaching order: each verb / adjective chunk brings
  its words (each word's `group`) and maybe new forms (`newForms`: polite,
  past, て, plain…), and drills each word + form in the first chunk where
  both are known (`VERB_CHUNKS` / `ADJ_CHUNKS` in `verbs.js`). Sentence
  chunks are in the same order, each sentence in the last chunk its grammar
  needs. A verb's `chapter` number
  is only part of its SRS card ids (`3_いく_masu`, like the sentences'
  `tr_3_0_…`) — keep it unchanged so saved progress carries over, and give a
  new verb any unused number.
- Bunkei in the wild (`bunkei-story.html`, `bunkei-story.js`) has twenty
  stories (`STORIES` in `bunkei-story-data.js`), each in N5 to N3 chapters
  and each using every pattern in `PATTERNS` (`bunkei-data.js`); after each
  sentence you pick what its pattern (underlined in green) means from four.
  The last four (`combo: true`, under "Patterns combined") use two or three
  patterns in every sentence: the answer is their ids joined by `+`
  (`te-miru+tai`), `hl` lists each one's underlined part, and the choices
  are such combinations with parts swapped.
  Adding a pattern to the drill means adding a sentence for it to every
  story — `test_bunkei_story.js` fails until you do, and checks the wrong
  choices (at the chapter's level, never one in `CLOSE`, never one the
  sentence also uses — `SIGNS` there).
- A typed English → Japanese Sentences answer also counts in another word
  order (友達と日曜日に… for 日曜日に友達と…) and with or without 私は for an
  "I" sentence: `sentence-orders.js` builds those versions from the words in
  `sentences-words.js`, conservatively (only noun phrases before a simple
  verb move; nothing moves into or out of a clause). `test_sentence_orders.js`
  lists what must and mustn't be accepted.
- `sentence-alternatives.js` adds the other right answers on top of those
  orders — 〜ないです / 〜ありません and では / じゃ, 私の or not with family
  words (母 = "my mother"), あなたは or not in questions, 家 read うち, 僕 for
  私 — each version tagged with how it differs (`kinds`), and checks typed
  English loosely (contractions, Mr. / Ms. / -san for さん, a / the / my
  where the Japanese doesn't say). The card's answer side lists them under
  "Also correct" with why each is right (`WHY`, `SHOW`), and a typed answer
  that was one of them gets that reason under "✓ Correct". A new kind of
  alternative is a rule in `RULES` with an entry in `WHY`;
  `test_sentence_alternatives.js` lists what must and mustn't be accepted.

- Conversation starters spot the hints an answer uses by meaning, not by
  spelling: the answer is split into words, each taken back to its
  dictionary form by `jp-deinflect.js` (泳いで → 泳ぐ), and compared with
  each hint's dictionary forms in `conversation-words.js`, built by
  `node scripts/build_conversation_words.mjs` (kuromoji, as above) from
  `conversation-data.js`. Re-run it after changing a question or hint;
  `test_conversation.js` fails if it's stale, and holds typical learner
  answers with the hints each must and mustn't unlock — add one when a
  sentence unlocks the wrong thing.

- The Vocab Quiz's topic sets (`vocab-groups.js`) are built by
  `node scripts/build_vocab_groups.mjs` (kuromoji, as above) from
  `vocabulary-data.js`: part of speech from kuromoji, topic from keywords in
  the English meaning (`THEMES` in the script), 20–50 words per set. Fix a
  word in the wrong topic in `scripts/vocab_group_overrides.json` and re-run;
  `test_vocab_groups.js` fails if a word is missing or a set is out of range.

- GTK - Easy Word Order (`guess-kanji.html`, `guess-kanji.js`) teaches the JLPT
  words in an order where most new words are made of kanji just met, read
  the same way (電車, 天気 → 電気), after
  [GuessWithAnki](https://github.com/BlaiseLabs/GuessWithAnki). The greedy
  path (`guess-path.js`, a port of its `core/path.py`) is planned in the
  browser from the words this learner has studied (`tokidoki_guess`, merged
  in `sync-merge.js`); cards are `guess:<word>|<kana>` in the SRS store,
  graded through `window.TokidokiSRS` (app.js's copy of the store). The
  words' kanji-by-kanji split, guessability, part of speech and example
  sentence are in `guess-words-data.js`, built by
  `node scripts/build_guess_words.mjs <GuessWithAnki>/guesswithanki/data <OpenJLPT>/data/json/vocab`
  (kuromoji, as above; clone both repos to run it: GuessWithAnki's
  KANJIDIC2 / JMdict files, OpenJLPT's parts of speech) from
  `vocabulary-data.js`. The example sentences are our own, one short easy
  sentence per word in `scripts/guess_examples.tsv` (word written as listed;
  never take them from another source, and don't attribute them); the
  script adds the furigana — the word's own reading from the list, kuromoji
  for the rest, with its misreadings put right in `FURIGANA_FIXES` — and
  `GUESS_CLASHES=1` lists sentences where kuromoji reads the word otherwise,
  to check by hand. The page also credits and embeds BlaiseLabs'
  GuessWithAnki video. `test_guess_path.js` covers the planner and the data.

## Japanese for tourists (blog post)

- `blog-japanese-for-tourists.html` is hand-written except its phrase
  sections, which `node scripts/render_tourist_post.mjs` writes between the
  `phrasebook:` markers from `tourist-phrases-data.js` (romaji first, then the
  meaning, then the Japanese; staff phrases and "they ask → you answer"
  exchanges in a second voice). Every phrase is in one VOICEVOX recording,
  `audio/tourist/phrases.mp3`, made by `scripts/generate_tourist_audio.py
  --voicevox $VV` (set up as below; `--check` checks the readings), and
  played one phrase at a time by `phrasebook.js`. After changing a phrase,
  re-record, then re-render; `test_tourist_phrases.js` fails while either is
  stale.

## Recorded voices (VOICEVOX)

Listening questions and News stories play pre-recorded MP3s made with
[VOICEVOX](https://voicevox.hiroshiba.jp/) instead of the browser's own
text-to-speech, so every device hears the same natural voice. Everything
else (single words, 🔊 on phrases, stories) still uses the browser voice via
`pronounce.js`.

- **Listening** — `scripts/generate_listening_audio.py` →
  `audio/listening/*.mp3` + `listening-audio.js`. The cast is `VOICES` /
  `NARRATOR` / `POOLS` in `listening.js` (style ids); `castFor()` picks a man
  and a woman per question from a hash of its id, and `buildScript()` sets
  the lines, pauses and speed.
- **News** — `scripts/generate_news_audio.py` → `audio/news/<id>-<level>.mp3`
  + `news-audio.js`. One newsreader, `NEWS_VOICE` in `news.js` (No.7
  アナウンス, style 30, in `6.vvm`), at `NEWS_SPEED` per level;
  `audioScript()` there is what gets said (headline, then each sentence).
  Re-run after changing a story — `test_news.js` fails when a recording's
  hash no longer matches its text.
- Both generators record the kanji text (most natural accent), compare
  VOICEVOX's reading with the furigana, and fall back to the furigana where
  it misreads (日本 as にっぽん, 行った as いった). Listening uses a fixed
  list (`SPEAK_AS_KANA`) plus per-line `say` overrides; News swaps kanji for
  their furigana automatically. `--check` only checks readings; unchanged
  scripts are skipped (`--force` re-records everything).
- The index files hold each recording's script hash and the start/end time
  of every line, which the pages use to highlight and replay single lines.
  The 🐢 buttons play the same file slower (`playbackRate`).
- Credit the voices on the page that plays them, as their terms require:
  `VOICEVOX:<character name>` (see the credits line on `listening.html` and
  the News pages).

Setting up VOICEVOX CORE 0.16 (not a site dependency; keep it out of the
repo, e.g. in a scratch directory). Its `download-linux-x64` tool needs the
GitHub API, which isn't reachable from the cloud sessions, so fetch the
release files directly:

```sh
VV=/path/to/vv; mkdir -p $VV/models $VV/onnxruntime $VV/dict && cd $VV
GH=https://github.com
curl -sSLO $GH/VOICEVOX/voicevox_core/releases/download/0.16.1/voicevox_core-0.16.1-cp310-abi3-manylinux_2_34_x86_64.whl
curl -sSL $GH/VOICEVOX/onnxruntime-builder/releases/download/voicevox_onnxruntime-1.17.3/voicevox_onnxruntime-linux-x64-1.17.3.tgz | tar xz -C onnxruntime --strip-components=1
curl -sSL $GH/r9y9/open_jtalk/releases/download/v1.11.1/open_jtalk_dic_utf_8-1.11.tar.gz | tar xz -C dict --strip-components=1
for n in 0 1 2 4 6 9 10 12 15 21; do curl -sSL -o models/$n.vvm $GH/VOICEVOX/voicevox_vvm/releases/download/0.16.1/$n.vvm; done
python3 -m venv venv && venv/bin/pip install voicevox_core-0.16.1-*.whl
cd - && $VV/venv/bin/python scripts/generate_news_audio.py --voicevox $VV
```

The listening voices need all ten models; News needs only `6.vvm`. ffmpeg
(with libmp3lame) encodes the MP3s. A News run takes about 15 seconds per
story and level on a cloud session.

## Adding today's news (daily task)

The News section gets three new stories a day. Each is real news from
Japan, told at N5, N4 and N3. To add them:

1. **Pick three stories.** Search the web for the last day or two of Japan
   news (Japan Times, Japan Today, nippon.com, NHK, Kyodo/Jiji via
   nippon.com, and Japanese-language searches, which often turn up more).
   Mix the topics: something serious (politics, economy, incidents),
   something from science, culture or sport, and avoid repeating a topic
   from the last few days unless there's real news. Skip stories that are
   mainly about violent crime or tragedy. Check every fact (dates,
   numbers, names, readings of names) against at least one source; say
   "may", "is suspected", "is expected" where the source does. Never
   invent quotes. Note the source URLs.
2. **Write them in `news-data.js`**, at the top of `NEWS_ITEMS` (newest
   first), using the format described at the top of that file:
   - `id` is `<date>-<short-slug>`, `date` is today.
   - **N5**: 6–7 short です/ます sentences, mostly N5 words; a harder word
     is fine with a note. **N4**: 6–7 sentences, more detail, N4 grammar.
     **N3**: 6–7 sentences in plain newspaper style (〜た / 〜だ / 〜ている,
     によると, 〜とみられる, 〜おそれがある…). N3 sentences must be longer
     on average than N5 (the test checks).
   - Furigana on every kanji run, as `漢字[かんじ]`. Write dates whose
     reading is special in kanji (七日[なのか], 十日[とおか],
     十四日[じゅうよっか]) so the voices read them right; other numbers can
     be digits with furigana on the counter only (4社[しゃ], 2022年[ねん]).
     Use the official reading for names (日本[にっぽん]シリーズ).
   - Names are coloured on the story pages (people, places, companies and
     groups, like NHK News Web Easy): add every new name to `person`,
     `place` or `org` in `scripts/news_names.json` as you write the story
     (step 3 lists any you missed).
   - A note (third element of a line) on anything the word and grammar
     lists don't explain: a news expression, a name, background. Notes are
     plain text — no furigana markup.
   - Three quiz questions (`quiz`), shown after the story: in English,
     each `[question, right answer, wrong, wrong, wrong]`, about what the
     story says (one set for all levels, so only facts the N5 version has
     too), with wrong answers that are plausible but clearly wrong.
3. **Build the word lists**: `node scripts/tokenize_news.mjs --misses`
   (after `npm install --no-save kuromoji`). Add every missing word to
   `scripts/news_extra_words.json` as `[reading, meaning, part of speech]`;
   names and compounds kuromoji splits oddly also go in `NEWS_WHOLE` in
   that script. Re-run until 0 words are missing and no possible names are
   listed (it exits with an error until each is in `person`, `place`,
   `org` or `not` in `scripts/news_names.json`; give new names in
   `news_extra_words.json` the part of speech `name`, `place name` or
   `organization` so `test_news.js` catches any left unsorted), then look
   over the new
   lines' words and grammar (a word linked to the wrong entry, like 弱さ →
   差, or a grammar point that doesn't fit). Fix by adding a word, tightening
   a rule in `NEWS_RULES`, or rephrasing the sentence.
4. **Make the pages**: `node scripts/render_news_pages.mjs` (story pages,
   week pages, `news.html`, pager links, sitemap).
5. **Record the audio**: set up VOICEVOX as above, then
   `.../venv/bin/python scripts/generate_news_audio.py --voicevox $VV --check`
   (every reading must match) and the same without `--check` to record. Only
   the new stories are recorded. Then re-run `render_news_pages.mjs`, since
   the story pages carry their recording times.
6. **Test and push**: `node test_news.js` (and the other tests), look at
   the new pages in a browser if you can (Playwright + Chromium is
   available: serve the repo with `python3 -m http.server` and open
   `news.html`), then commit and push to `main`.

## Android app

- `android/` is a native Android app (Kotlin + Compose, no WebView) with the
  site's content. It reads JSON exported from the site's data files by
  `node android/scripts/export_data.mjs`; re-run it after changing them.
  Build with `cd android && ./gradlew assembleDebug` (see `android/README.md`).
- It logs in to the same accounts and syncs the same Firestore document as
  the website: `android/…/sync/SyncMerge.kt` is a Kotlin port of
  `sync-merge.js` — change the two together and re-run
  `node android/scripts/sync_fixtures.mjs` and
  `cd android && ./gradlew testDebugUnitTest`. Its SRS card ids are the
  website's, so don't rename ids on one side only. The emailed login link
  for the app lands on `app-login.html` (noindex, not in the sitemap), which
  passes the code to the app; that page must not load `sync.js`.
