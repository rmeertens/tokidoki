package com.tokidoki.app.data

import android.content.Context
import kotlinx.serialization.json.Json

/** Loads the JSON exported from the website (android/scripts/export_data.mjs), once each. */
class Repository(private val context: Context) {
    private val json = Json { ignoreUnknownKeys = true }

    private inline fun <reified T> read(name: String): T =
        context.assets.open("data/$name").bufferedReader().use { json.decodeFromString(it.readText()) }

    val kana: KanaData by lazy { read("kana.json") }
    val vocab: Map<String, List<VocabWord>> by lazy { read("vocab.json") }
    val kanji: Map<String, List<KanjiEntry>> by lazy { read("kanji.json") }
    val conjugation: ConjugationData by lazy { read("conjugation.json") }
    val particles: ParticleData by lazy { read("particles.json") }
    val sentences: List<SentenceChunk> by lazy { read("sentences.json") }
    val reading: ReadingData by lazy { read("reading.json") }
    val news: List<NewsItem> by lazy { read("news.json") }
    val phrases: PhrasesData by lazy { read("phrases.json") }

    fun form(id: String): FormInfo? = conjugation.forms.firstOrNull { it.id == id }
}
