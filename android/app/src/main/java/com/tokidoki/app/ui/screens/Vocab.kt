package com.tokidoki.app.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Button
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.SnapshotStateList
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tokidoki.app.data.VocabWord
import com.tokidoki.app.ui.components.ChipRow
import com.tokidoki.app.ui.components.FlashcardRound
import com.tokidoki.app.ui.components.LocalDeps
import com.tokidoki.app.ui.components.ProgressLine
import com.tokidoki.app.ui.components.Screen
import com.tokidoki.app.ui.components.SpeakButton
import com.tokidoki.app.ui.theme.Border
import com.tokidoki.app.ui.theme.InkDim
import com.tokidoki.app.ui.theme.InkMuted

private fun vocabId(level: String, w: VocabWord) = "vocab_${level}_${w.word}_${w.kana}"

@Composable
fun VocabScreen(onBack: () -> Unit, openCards: (String) -> Unit) {
    val deps = LocalDeps.current
    var level by rememberSaveable { mutableStateOf("N5") }
    var query by rememberSaveable { mutableStateOf("") }
    val revealed: SnapshotStateList<String> = remember { mutableStateListOf() }
    val all = deps.repo.vocab[level].orEmpty()
    val words = remember(level, query) {
        val q = query.trim().lowercase()
        if (q.isEmpty()) all else all.filter { it.word.contains(q) || it.kana.contains(q) || it.meaning.lowercase().contains(q) }
    }
    Screen("Vocabulary", onBack) { pad ->
        LazyColumn(Modifier.fillMaxSize().padding(pad), contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp)) {
            item {
                ChipRow(listOf("N5", "N4", "N3"), level, { level = it })
                Spacer(Modifier.height(8.dp))
                ProgressLine(deps.srs.progress(all.map { vocabId(level, it) }).first, all.size)
                Spacer(Modifier.height(8.dp))
                Button(onClick = { openCards(level) }, modifier = Modifier.fillMaxWidth().height(48.dp)) { Text("Flashcards ($level)") }
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = query,
                    onValueChange = { query = it },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    leadingIcon = { Icon(Icons.Default.Search, null) },
                    placeholder = { Text("Search Japanese or English") },
                )
                Text("${words.size} words · tap a word to reveal its meaning", color = InkMuted, fontSize = 12.sp, modifier = Modifier.padding(vertical = 8.dp))
            }
            items(words, key = { it.word + "|" + it.kana + "|" + it.meaning }) { w ->
                val key = w.word + "|" + w.kana
                val shown = key in revealed
                Row(
                    Modifier
                        .fillMaxWidth()
                        .clickable { if (shown) revealed.remove(key) else revealed.add(key) }
                        .padding(vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(Modifier.weight(1f)) {
                        Text(w.word, fontSize = 20.sp)
                        if (w.kana != w.word) Text(w.kana, fontSize = 13.sp, color = InkDim)
                    }
                    Text(
                        if (shown) w.meaning else "· · ·",
                        modifier = Modifier.weight(1.3f),
                        color = if (shown) com.tokidoki.app.ui.theme.Ink else InkMuted,
                        textAlign = TextAlign.End,
                    )
                    SpeakButton(w.kana)
                }
                HorizontalDivider(color = Border)
            }
        }
    }
}

@Composable
fun VocabCardsScreen(level: String, onBack: () -> Unit) {
    val deps = LocalDeps.current
    FlashcardRound(
        title = "Vocabulary $level",
        pool = deps.repo.vocab[level].orEmpty(),
        id = { vocabId(level, it) },
        onBack = onBack,
        front = { w -> Text(w.word, fontSize = 48.sp, textAlign = TextAlign.Center) },
        back = { w ->
            if (w.kana != w.word) Text(w.kana, fontSize = 24.sp, color = InkDim)
            Text(w.meaning, fontSize = 22.sp, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 8.dp))
            SpeakButton(w.kana)
        },
    )
}
