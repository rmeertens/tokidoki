package com.tokidoki.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tokidoki.app.data.KanjiEntry
import com.tokidoki.app.ui.components.ChipRow
import com.tokidoki.app.ui.components.FlashcardRound
import com.tokidoki.app.ui.components.LocalDeps
import com.tokidoki.app.ui.components.ProgressLine
import com.tokidoki.app.ui.components.Screen
import com.tokidoki.app.ui.theme.Border
import com.tokidoki.app.ui.theme.Card
import com.tokidoki.app.ui.theme.Green
import com.tokidoki.app.ui.theme.InkDim

val KANJI_LEVELS = listOf("N5", "N4", "N3", "N2", "N1")

/** The website's card id, so progress is shared with it. */
fun kanjiId(level: String, dir: String, kanji: String) =
    "kanjiquiz_${level.lowercase()}_${if (dir == "m2k") "meaning-to-kanji" else "kanji-to-meaning"}_$kanji"

@Composable
fun KanjiScreen(onBack: () -> Unit, openQuiz: (level: String, dir: String) -> Unit) {
    val deps = LocalDeps.current
    var level by rememberSaveable { mutableStateOf("N5") }
    var open by remember { mutableStateOf<KanjiEntry?>(null) }
    val list = deps.repo.kanji[level].orEmpty()
    Screen("Kanji Quiz", onBack) { pad ->
        LazyVerticalGrid(
            columns = GridCells.Adaptive(64.dp),
            modifier = Modifier.fillMaxSize().padding(pad),
            contentPadding = PaddingValues(16.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            item(span = { GridItemSpan(maxLineSpan) }) {
                Column {
                    ChipRow(KANJI_LEVELS, level, { level = it })
                    Spacer(Modifier.height(12.dp))
                    val (done, total) = deps.srs.progress(list.map { kanjiId(level, "k2m", it.kanji) })
                    ProgressLine(done, total)
                    Spacer(Modifier.height(12.dp))
                    Button(onClick = { openQuiz(level, "k2m") }, modifier = Modifier.fillMaxWidth().height(48.dp)) { Text("Kanji → meaning") }
                    Spacer(Modifier.height(8.dp))
                    OutlinedButton(onClick = { openQuiz(level, "m2k") }, modifier = Modifier.fillMaxWidth().height(48.dp)) { Text("Meaning → kanji") }
                    Spacer(Modifier.height(8.dp))
                    Text("${list.size} kanji · tap one for its readings", color = InkDim, fontSize = 13.sp)
                }
            }
            items(list, key = { it.kanji }) { k ->
                val learned = deps.srs.isLearned(kanjiId(level, "k2m", k.kanji))
                Column(
                    Modifier
                        .aspectRatio(1f)
                        .background(if (learned) Green.copy(alpha = 0.12f) else Card, RoundedCornerShape(10.dp))
                        .border(1.dp, if (learned) Green else Border, RoundedCornerShape(10.dp))
                        .clickable { open = k },
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) { Text(k.kanji, fontSize = 28.sp) }
            }
        }
    }
    open?.let { k ->
        AlertDialog(
            onDismissRequest = { open = null },
            confirmButton = { TextButton(onClick = { open = null }) { Text("Close") } },
            title = { Text(k.kanji, fontSize = 48.sp) },
            text = { KanjiDetails(k) },
        )
    }
}

@Composable
fun KanjiDetails(k: KanjiEntry) {
    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
        Text(k.meaning, fontSize = 20.sp, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center)
        if (k.on.isNotBlank()) Text("On: ${k.on}", fontSize = 16.sp, color = InkDim, modifier = Modifier.padding(top = 8.dp))
        if (k.kun.isNotBlank()) Text("Kun: ${k.kun}", fontSize = 16.sp, color = InkDim, modifier = Modifier.padding(top = 4.dp))
    }
}

@Composable
fun KanjiQuizScreen(level: String, dir: String, onBack: () -> Unit) {
    val deps = LocalDeps.current
    val list = deps.repo.kanji[level].orEmpty()
    FlashcardRound(
        title = "Kanji $level",
        pool = list,
        id = { kanjiId(level, dir, it.kanji) },
        onBack = onBack,
        front = { k ->
            if (dir == "m2k") Text(k.meaning, fontSize = 28.sp, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center)
            else Text(k.kanji, fontSize = 96.sp)
        },
        back = { k ->
            if (dir == "m2k") Text(k.kanji, fontSize = 96.sp)
            KanjiDetails(k.copy(meaning = if (dir == "m2k") "" else k.meaning))
        },
    )
}
