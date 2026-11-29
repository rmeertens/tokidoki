package com.tokidoki.app.data

import android.content.Context
import android.speech.tts.TextToSpeech
import java.util.Locale

/** Reads Japanese aloud with the phone's text-to-speech engine. */
class Speaker(context: Context) : TextToSpeech.OnInitListener {
    private val tts = TextToSpeech(context.applicationContext, this)
    var available = false
        private set

    override fun onInit(status: Int) {
        if (status == TextToSpeech.SUCCESS) {
            val r = tts.setLanguage(Locale.JAPANESE)
            available = r != TextToSpeech.LANG_MISSING_DATA && r != TextToSpeech.LANG_NOT_SUPPORTED
            tts.setSpeechRate(0.9f)
        }
    }

    /** Speaks text in {漢字|かな} markup, reading the furigana. */
    fun speak(markup: String) {
        if (!available) return
        tts.speak(Furigana.reading(markup), TextToSpeech.QUEUE_FLUSH, null, markup.hashCode().toString())
    }

    fun shutdown() = tts.shutdown()
}
