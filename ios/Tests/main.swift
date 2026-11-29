// Checks for the app's logic (Tokidoki/Core, Foundation only) against the
// shipped data. No Xcode needed; from ios/:
//
//   swiftc -o /tmp/core-tests Tokidoki/Core/*.swift Tests/main.swift && /tmp/core-tests
//
// (on Linux: docker run --rm -v "$PWD":/ios -w /ios swift:6.0-jammy sh -c '<the line above>')
import Foundation

var passed = 0
var failed = 0
func check(_ ok: Bool, _ what: String) {
    if ok { passed += 1 } else { failed += 1; print("  FAIL: \(what)") }
}

// Furigana
let line = "お、ねだん以上[いじょう]。Nitori 2025"
check(Furigana.plain(line) == "お、ねだん以上。Nitori 2025", "plain text drops the readings")
check(Furigana.kana(line) == "お、ねだんいじょう。Nitori 2025", "kana text uses the readings")
check(Furigana.segments("一人[ひとり]です") == [
    RubySegment(base: "一人", reading: "ひとり"), RubySegment(base: "です", reading: nil),
], "a kanji run and its reading")
check(Furigana.segments("時々[ときどき]") == [RubySegment(base: "時々", reading: "ときどき")], "々 is part of the run")
check(Furigana.plain("漢字 [x] 東京") == "漢字 [x] 東京", "brackets not right after kanji stay")
check(Furigana.plain("東京[") == "東京[" && Furigana.plain("東京[]") == "東京[]", "unfinished markup stays")
check(Furigana.units("食[た]べる。Nitori's 2") == [
    RubySegment(base: "食", reading: "た"), RubySegment(base: "べ", reading: nil),
    RubySegment(base: "る", reading: nil), RubySegment(base: "。", reading: nil),
    RubySegment(base: "Nitori's", reading: nil), RubySegment(base: " ", reading: nil),
    RubySegment(base: "2", reading: nil),
], "units: one per character, Latin words whole")
check(Furigana.boxes("「行[い]こう。」と、花[はな]。").map { $0.map(\.base).joined() } == [
    "「行", "こ", "う。」", "と、", "花。",
], "boxes: no line starts with 。」、 or ends with 「")

// SRS: the site's rules (gradeCard in app.js)
let now = Date(timeIntervalSince1970: 1_800_000_000)
var card = SRS.grade(CardState(), .good, now: now)
check(card.interval == 1 && card.repetitions == 1 && card.easeFactor == 2.5, "first Good: 1 day")
check(card.nextReview == now.addingTimeInterval(86_400), "due a day later")
check(!card.isDue(now: now) && card.isDue(now: now.addingTimeInterval(86_400)), "isDue")
card = SRS.grade(card, .good, now: now)
check(card.interval == 3 && card.easeFactor == 2.5, "second Good: 3 days")
card = SRS.grade(card, .good, now: now)
check(card.interval == 8 && card.easeFactor == 2.5, "third Good: 3 × 2.5 → 8 days")
card = SRS.grade(card, .easy, now: now)
check(card.interval == 26 && card.easeFactor == 2.6, "Easy: 8 × 2.5 × 1.3 → 26 days, and easier")
card = SRS.grade(card, .again, now: now)
check(card.interval == 0 && card.repetitions == 0 && card.easeFactor == 2.6 && card.isDue(now: now), "Again: due now")
let saved = try JSONDecoder().decode(CardState.self, from: JSONEncoder().encode(card))
check(saved == card, "a card survives saving")

// The shipped data
let dataDir = URL(fileURLWithPath: CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "Tokidoki/Data")
let library = try Library(directory: dataDir)
check(library.kana.hiragana.count == 104 && library.kana.katakana.count == 104, "104 hiragana and katakana")
for level in Level.allCases {
    let words = library.words(level)
    check(words.count > 500, "\(level.title) has words")
    check(Set(words.map { Deck.cardID(level, $0) }).count == words.count, "\(level.title) card ids are unique")
    check(words.allSatisfy { !$0.kanji.isEmpty && !$0.kana.isEmpty && !$0.meaning.isEmpty }, "\(level.title) words are filled in")
}
let phrases = library.phrases
check(phrases.groups.first?.id == "travel", "tourist phrases come first")
check(phrases.groups.allSatisfy { !phrases.categories(in: $0).isEmpty }, "every group has categories")
check(phrases.categories.allSatisfy { c in phrases.groups.contains { $0.id == c.group } }, "every category has a group")
check(Set(phrases.categories.map(\.id)).count == phrases.categories.count, "category ids are unique")
check(phrases.categories.allSatisfy { !$0.phrases.isEmpty }, "every category has phrases")
let all = phrases.categories.flatMap(\.phrases)
check(all.allSatisfy { !$0.jp.isEmpty && !$0.en.isEmpty }, "every phrase has Japanese and English")
check(all.allSatisfy { p in !Furigana.plain(p.jp).contains("[") && !Furigana.kana(p.jp).contains { Furigana.isKanji($0) } },
      "every kanji in a phrase has a reading")
check(all.allSatisfy { !($0.note ?? "").contains("<") }, "notes are plain text")
check(phrases.categories(in: phrases.groups[0]).flatMap(\.phrases).allSatisfy { $0.ro != nil }, "tourist phrases have romaji")

// Kana quiz
var rng = SystemRandomNumberGenerator()
var last: Kana?
var quizOK = true
for _ in 0..<500 {
    let q = KanaQuiz.question(from: library.kana.hiragana, avoiding: last, using: &rng)
    quizOK = quizOK && q.choices.count == 4 && Set(q.choices).count == 4
        && q.choices.contains(q.kana.romaji) && q.kana != last
    last = q.kana
}
check(quizOK, "kana questions: four different readings, the answer among them, never the same kana twice")
let tiny = [Kana(kana: "あ", romaji: "a")]
check(KanaQuiz.question(from: tiny, avoiding: tiny[0], using: &rng).choices == ["a"], "a pool of one still gives a question")

// Deck
let n5 = library.words(.n5)
var states: [String: CardState] = [:]
check(Deck.session(n5, level: .n5, states: states, now: now) == Array(n5.prefix(10)), "a new deck starts with its first ten words")
check(Deck.counts(n5, level: .n5, states: states, now: now) == Deck.Counts(due: 0, new: n5.count, waiting: 0), "all new at first")
states[Deck.cardID(.n5, n5[0])] = SRS.grade(CardState(), .good, now: now)                              // due tomorrow
states[Deck.cardID(.n5, n5[1])] = SRS.grade(CardState(), .again, now: now.addingTimeInterval(-60))      // due a minute ago
states[Deck.cardID(.n5, n5[2])] = SRS.grade(CardState(), .again, now: now.addingTimeInterval(-3600))    // due an hour ago
check(Deck.counts(n5, level: .n5, states: states, now: now) == Deck.Counts(due: 2, new: n5.count - 3, waiting: 1), "due, new and waiting")
check(Deck.session(n5, level: .n5, states: states, newLimit: 2, now: now) == [n5[2], n5[1], n5[3], n5[4]],
      "due words first, longest overdue first, then new ones")
check(Deck.session(n5, level: .n4, states: states, newLimit: 1, now: now) == [n5[0]], "levels keep separate cards")

print("\n\(passed) passed, \(failed) failed")
exit(failed == 0 ? 0 : 1)
