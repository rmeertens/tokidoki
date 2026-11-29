package com.tokidoki.app.ui.screens

import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tokidoki.app.data.Furigana
import com.tokidoki.app.ui.components.ChipRow
import com.tokidoki.app.ui.components.FlashcardRound
import com.tokidoki.app.ui.components.FuriText
import com.tokidoki.app.ui.components.ListRow
import com.tokidoki.app.ui.components.LocalDeps
import com.tokidoki.app.ui.components.Screen
import com.tokidoki.app.ui.components.SectionTitle
import com.tokidoki.app.ui.components.SpeakButton
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue

@Composable
fun SentenceChunksScreen(onBack: () -> Unit, openChunk: (id: String, dir: String) -> Unit) {
    val deps = LocalDeps.current
    var dir by rememberSaveable { mutableStateOf("ja-en") }
    Screen("Sentences", onBack) { pad ->
        LazyColumn(Modifier.fillMaxSize().padding(pad), contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 24.dp)) {
            item {
                ChipRow(listOf("ja-en", "en-ja"), dir, { dir = it }, label = { if (it == "ja-en") "Japanese → English" else "English → Japanese" })
            }
            for ((level, list) in deps.repo.sentences.groupBy { it.level }) {
                item { SectionTitle(level) }
                items(list, key = { it.id }) { ch ->
                    val (done, total) = deps.srs.progress(ch.sentences.map { sentenceId(it.id, dir) })
                    ListRow(ch.title, ch.sub, level = ch.level, trailing = "$done/$total") { openChunk(ch.id, dir) }
                }
            }
        }
    }
}

@Composable
fun SentenceDeckScreen(chunkId: String, dir: String, onBack: () -> Unit) {
    val deps = LocalDeps.current
    val chunk = deps.repo.sentences.first { it.id == chunkId }
    FlashcardRound(
        title = chunk.title,
        pool = chunk.sentences,
        id = { sentenceId(it.id, dir) },
        onBack = onBack,
        front = { s ->
            if (dir == "en-ja") Text(s.en, fontSize = 24.sp, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center)
            else FuriText(s.ja, size = 26.sp, center = true)
        },
        back = { s ->
            if (dir == "en-ja") FuriText(s.ja, size = 26.sp, center = true)
            else Text(s.en, fontSize = 22.sp, textAlign = TextAlign.Center)
            SpeakButton(s.ja)
            if (dir == "en-ja") Text(Furigana.reading(s.ja), fontSize = 14.sp, textAlign = TextAlign.Center)
        },
    )
}

/** The website's card id, so progress is shared with it. */
fun sentenceId(id: String, dir: String) = "${id}_${if (dir == "en-ja") "en-to-ja" else "ja-to-en"}"
