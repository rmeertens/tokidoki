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
