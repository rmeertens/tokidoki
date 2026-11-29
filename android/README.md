# Tokidoki for Android

A native Android app (Kotlin + Jetpack Compose, no WebView) with the website's
content: verb and adjective conjugation drills, Sentences, Particles, Stories,
Memes & Jokes, News (N5 / N4 / N3), Phrases, Japanese for tourists, Kana,
Kanji and Vocabulary. Flashcards use the same Again / Good spaced repetition
as the site, stored on the phone; Japanese is read aloud with the phone's
text-to-speech.

## Data

The app reads JSON in `app/src/main/assets/data/`, exported from the
website's data files (`kana.js`, `verbs.js`, `stories-data.js`,
`news-data.js`, …). After changing the site's data, re-export:

    node android/scripts/export_data.mjs

Furigana `漢字[かんじ]` and `<ruby>` become `{漢字|かんじ}`, which the app
draws above the text.

## Build

Needs JDK 17 and the Android SDK (platform 35). Set `sdk.dir` in
`android/local.properties` or `ANDROID_HOME`, then:

    cd android
    ./gradlew assembleDebug     # app/build/outputs/apk/debug/app-debug.apk
    ./gradlew installDebug      # onto a running emulator / phone

## Login and sync

The Account screen (top right on the home screen) logs in to the same
accounts as the website and keeps progress in the same Firestore document,
`users/{uid}`, in the same layout — so the phone, the website and other
devices share it.

- `sync/Store.kt` holds what the website keeps in localStorage: `tokidoki_…`
  keys with JSON strings. `data/Srs.kt` is the website's scheduling
  (`gradeCard` in `app.js`) on `tokidoki_srs`, with the website's card ids,
  and counts reviews as the website does (`tokidoki_stats`,
  `tokidoki_daylog`, `tokidoki_review_totals`). Keys the app doesn't use
  (the theme, word flashcards…) are kept and passed on untouched.
- `sync/SyncMerge.kt` is `sync-merge.js` in Kotlin (merge rules for the keys
  the app writes, and the account document's layout). Change them together.
- `sync/Account.kt` does the login and the sync over Firebase's REST APIs
  (no Firebase SDK, no `google-services.json`), like `sync.js`: read `rev`,
  download only if another device wrote, merge, write only what changed with
  an `updateTime` precondition. `sync/SyncRunner.kt` decides when: 30 s after
  the last review, when the app is left, when it's opened again.
- Login is by emailed link. The link opens `app-login.html` on the website,
  which hands its code to the app (`tokidoki://login?oobCode=…`); the link
  can also be pasted in the app. Google sign-in isn't in the app: someone
  who uses Google on the website logs in with the link sent to that Gmail
  address, which reaches the same account.
- Vocabulary cards (`vocab_…`) exist only in the app; they sync between
  phones but the website doesn't show them.

Tests: `./gradlew testDebugUnitTest` checks `SyncMerge` against results from
`sync-merge.js` (`node scripts/sync_fixtures.mjs` regenerates them). With the
Firebase emulators running (`firebase emulators:start --only auth,firestore`
with the repo's `firestore.rules`, ports 9099 / 8080),
`TOKIDOKI_EMULATOR=1 ./gradlew testDebugUnitTest` also runs login and sync
end to end: two phones and the website's own merge code on one account.
