package com.tokidoki.app.ui.screens

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tokidoki.app.ui.components.LocalDeps
import com.tokidoki.app.ui.components.ProgressLine
import com.tokidoki.app.ui.components.Screen
import com.tokidoki.app.ui.components.SectionTitle
import com.tokidoki.app.ui.components.TCard
import com.tokidoki.app.ui.theme.InkDim
import com.tokidoki.app.ui.theme.Red

@Composable
fun ProgressScreen(onBack: () -> Unit) {
    val deps = LocalDeps.current
    val srs = deps.srs
    val repo = deps.repo
    var version by remember { mutableIntStateOf(0) }
    var confirm by remember { mutableStateOf(false) }
    Screen("Your progress", onBack) { pad ->
        @Suppress("UNUSED_EXPRESSION") version
        LocalDeps.current.sync.changes  // read again after a sync
        Column(Modifier.fillMaxSize().padding(pad).padding(16.dp).verticalScroll(rememberScrollState())) {
            TCard(Modifier.fillMaxWidth()) {
                Text("Today", color = InkDim)
                Text("${srs.reviewsToday} cards", fontSize = 28.sp, fontWeight = FontWeight.Bold)
                Text("All time: ${srs.totalGood} good · ${srs.totalAgain} again", color = InkDim)
            }
            SectionTitle("Learned")
            val rows = listOf(
                "Hiragana" to repo.kana.hiragana.map { "kana_hiragana_${it.kana}" },
                "Katakana" to repo.kana.katakana.map { "kana_katakana_${it.kana}" },
                "Verbs" to repo.conjugation.verbChunks.flatMap { c -> c.cards.map { it.id } },
                "Adjectives" to repo.conjugation.adjChunks.flatMap { c -> c.cards.map { it.id } },
                "Particles" to repo.particles.items.map { "particle_${it.id}" },
            ) + KANJI_LEVELS.map { l -> "Kanji $l" to repo.kanji[l].orEmpty().map { kanjiId(l, "k2m", it.kanji) } } +
                listOf("N5", "N4", "N3").map { l -> "Vocabulary $l" to repo.vocab[l].orEmpty().map { "vocab_${l}_${it.word}_${it.kana}" } }
            for ((name, ids) in rows) {
                TCard(Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
                    Text(name, fontWeight = FontWeight.SemiBold)
                    Spacer(Modifier.height(6.dp))
                    val (d, t) = srs.progress(ids)
                    ProgressLine(d, t)
                }
            }
            Spacer(Modifier.height(16.dp))
            OutlinedButton(onClick = { confirm = true }, modifier = Modifier.fillMaxWidth()) { Text("Reset all progress", color = Red) }
            Spacer(Modifier.height(16.dp))
            Text("Content from tokidoki — the Japanese practice website. Vocabulary from elzup/jlpt-word-list (MIT).", color = InkDim, fontSize = 12.sp)
        }
    }
    if (confirm) AlertDialog(
        onDismissRequest = { confirm = false },
        confirmButton = { TextButton(onClick = { srs.reset(); version++; confirm = false }) { Text("Reset", color = Red) } },
        dismissButton = { TextButton(onClick = { confirm = false }) { Text("Cancel") } },
        title = { Text("Reset progress?") },
        text = { Text("This forgets every card you've studied on this phone.") },
    )
}
