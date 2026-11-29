package com.tokidoki.app.data

import kotlinx.serialization.Serializable

@Serializable
data class Kana(val kana: String, val romaji: String)

@Serializable
data class KanaData(val hiragana: List<Kana>, val katakana: List<Kana>)

@Serializable
data class VocabWord(val word: String, val kana: String, val meaning: String)

@Serializable
data class KanjiEntry(val kanji: String, val meaning: String, val on: String = "", val kun: String = "")

@Serializable
data class FormInfo(
    val id: String,
    val name: String,
    val nameJp: String,
    val hint: String,
    val level: String,
    val explanation: String = "",
)

@Serializable
data class ConjCard(
    val id: String,
    val word: String,
    val reading: String,
    val meaning: String,
    val type: String,
    val form: String,
    val answers: List<String>,
)

@Serializable
data class ConjChunk(
    val id: String,
    val level: String,
    val title: String,
    val sub: String,
    val more: Boolean = false,
    val newForms: List<String>,
    val words: List<String>,
    val cards: List<ConjCard>,
)

@Serializable
data class ConjugationData(
    val forms: List<FormInfo>,
    val verbChunks: List<ConjChunk>,
    val adjChunks: List<ConjChunk>,
)

@Serializable
data class ParticleItem(
    val id: String,
    val level: String,
    val particle: String,
    val en: String,
    val before: String,
    val after: String,
)

@Serializable
data class ParticleData(
    val list: List<String>,
    val romaji: Map<String, String>,
    val distractors: Map<String, List<String>>,
    val explanations: Map<String, String>,
    val items: List<ParticleItem>,
)

@Serializable
data class Sentence(val id: String, val ja: String, val en: String)

@Serializable
data class SentenceChunk(
    val id: String,
    val level: String,
    val title: String,
    val sub: String,
    val sentences: List<Sentence>,
)

@Serializable
data class GlossEntry(val r: String, val m: String, val p: String = "")

@Serializable
data class GrammarPoint(val level: String, val title: String, val pattern: String = "", val note: String = "")

@Serializable
data class Token(val t: String, val k: String? = null)

@Serializable
data class GrammarRef(val id: String, val snip: String? = null)

@Serializable
data class StorySentence(val en: String, val tokens: List<Token>, val grammar: List<GrammarRef> = emptyList())

@Serializable
data class Story(
    val id: String,
    val level: String,
    val title: String,
    val titleEn: String,
    val sentences: List<StorySentence>,
    val size: String? = null,
    val kind: String? = null,
    val emoji: String? = null,
    val punch: String? = null,
)

@Serializable
data class ReadingData(
    val glossary: Map<String, GlossEntry>,
    val grammar: Map<String, GrammarPoint>,
    val stories: List<Story>,
    val memes: List<Story>,
)

@Serializable
data class NewsSource(val name: String, val url: String)

@Serializable
data class NewsLine(val jp: String, val en: String, val note: String? = null)

@Serializable
data class NewsLevel(val title: String, val lines: List<NewsLine>)

@Serializable
data class NewsItem(
    val id: String,
    val date: String,
    val emoji: String,
    val titleEn: String,
    val sources: List<NewsSource> = emptyList(),
    val quiz: List<List<String>> = emptyList(),
    val levels: Map<String, NewsLevel>,
)

@Serializable
data class PhraseGroup(val id: String, val title: String)

@Serializable
data class Phrase(val jp: String, val en: String, val note: String = "")

@Serializable
data class PhraseStoryLine(val who: String, val jp: String, val en: String)

@Serializable
data class PhraseStory(val title: String, val titleEn: String, val lines: List<PhraseStoryLine>)

@Serializable
data class PhraseCategory(
    val id: String,
    val group: String,
    val emoji: String,
    val title: String,
    val titleEn: String,
    val blurb: String,
    val phrases: List<Phrase>,
    val story: PhraseStory? = null,
)

@Serializable
data class TouristItem(
    val ro: String,
    val en: String,
    val jp: String,
    val note: String = "",
    val who: String? = null,
    val answers: List<TouristItem> = emptyList(),
    val answerNote: String = "",
)

@Serializable
data class TouristSection(val id: String, val title: String, val intro: String, val items: List<TouristItem>)

@Serializable
data class PhrasesData(
    val groups: List<PhraseGroup>,
    val categories: List<PhraseCategory>,
    val tourist: List<TouristSection>,
)
