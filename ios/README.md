# Tokidoki for iOS

A native iOS app (Swift, SwiftUI — no web view) with a first part of what
the site offers, working offline:

- **Kana** — the hiragana and katakana charts (tap to hear one) and a
  four-choice quiz.
- **Words** — the JLPT N5 / N4 / N3 word lists with search, and flashcards
  with the site's spaced repetition (Again / Good / Easy; due words first,
  then ten new ones). Progress is kept on the device.
- **Phrases** — the tourist phrases and every Phrases category, with
  furigana above the kanji, English and notes, read aloud by the system's
  Japanese voice (normal or slow).

## Running it

Open `Tokidoki.xcodeproj` in Xcode 16 or later and run the `Tokidoki` scheme
on a simulator or device (iOS 17+). For a device, pick your team under
Signing & Capabilities. There are no dependencies.

## Layout

- `Tokidoki/Core` — the logic, Foundation only: furigana markup, SRS, the
  kana quiz, which cards to study, the data model.
- `Tokidoki/Views`, `Tokidoki/*.swift` — the SwiftUI screens, colours (the
  site's, light and dark), speech and saved progress.
- `Tokidoki/Data/*.json` — the kana, words and phrases, written from the
  site's data files by `node scripts/build_ios_data.mjs` (run from the
  repository root). Don't edit them by hand; `node test_ios.js` fails while
  they are stale.
- `Tests/main.swift` — checks for `Core` against the shipped data. They need
  only a Swift compiler; the command is at the top of the file.

Files added under `Tokidoki/` are picked up by the project on their own
(it's a synchronized folder), so `project.pbxproj` doesn't list them.
