package com.tokidoki.app.ui.screens

import android.content.Intent
import android.net.Uri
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
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tokidoki.app.data.Furigana
import com.tokidoki.app.ui.components.ChipRow
import com.tokidoki.app.ui.components.FuriText
import com.tokidoki.app.ui.components.LocalDeps
import com.tokidoki.app.ui.components.Screen
import com.tokidoki.app.ui.components.SectionTitle
import com.tokidoki.app.ui.components.SpeakButton
import com.tokidoki.app.ui.components.TCard
import com.tokidoki.app.ui.theme.Accent
import com.tokidoki.app.ui.theme.Green
import com.tokidoki.app.ui.theme.InkDim
import com.tokidoki.app.ui.theme.Red
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

private fun prettyDate(d: String): String = runCatching {
    LocalDate.parse(d).format(DateTimeFormatter.ofPattern("EEEE d MMMM yyyy", Locale.ENGLISH))
}.getOrDefault(d)

@Composable
fun NewsListScreen(onBack: () -> Unit, open: (String) -> Unit) {
    val deps = LocalDeps.current
    var level by rememberSaveable { mutableStateOf("N5") }
    Screen("News", onBack) { pad ->
        LazyColumn(Modifier.fillMaxSize().padding(pad), contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 24.dp)) {
            item {
                ChipRow(listOf("N5", "N4", "N3"), level, { level = it })
                Text("Every story is told at N5, N4 and N3.", color = InkDim, fontSize = 13.sp, modifier = Modifier.padding(top = 4.dp))
            }
            for ((date, items) in deps.repo.news.groupBy { it.date }) {
                item(key = "d$date") { SectionTitle(prettyDate(date)) }
                items(items, key = { it.id }) { n ->
                    val lv = n.levels[level] ?: n.levels.values.first()
                    TCard(Modifier.fillMaxWidth().padding(vertical = 4.dp), onClick = { open("${n.id}|$level") }) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(n.emoji, fontSize = 30.sp)
                            Spacer(Modifier.padding(6.dp))
                            Column {
                                Text(Furigana.plain(lv.title), fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
                                Text(n.titleEn, color = InkDim, fontSize = 13.sp)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun NewsStoryScreen(arg: String, onBack: () -> Unit) {
    val deps = LocalDeps.current
    val (id, startLevel) = arg.split("|").let { it[0] to it.getOrElse(1) { "N5" } }
    val item = deps.repo.news.first { it.id == id }
    var level by rememberSaveable { mutableStateOf(startLevel) }
    var furigana by rememberSaveable { mutableStateOf(true) }
    val open = remember(level) { mutableStateListOf<Int>() }
    val answers = remember { mutableStateMapOf<Int, String>() }
    val ctx = LocalContext.current
    val lv = item.levels[level] ?: item.levels.values.first()

    Screen(item.titleEn, onBack, actions = {
        TextButton(onClick = { furigana = !furigana }) { Text(if (furigana) "あ✓" else "あ") }
    }) { pad ->
        LazyColumn(Modifier.fillMaxSize().padding(pad), contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 32.dp)) {
            item {
                ChipRow(item.levels.keys.toList(), level, { level = it })
                Text(prettyDate(item.date), color = InkDim, fontSize = 13.sp, modifier = Modifier.padding(top = 8.dp))
                Text(item.emoji, fontSize = 48.sp, modifier = Modifier.padding(top = 4.dp))
                FuriText(lv.title, size = 24.sp, weight = FontWeight.Bold, showFurigana = furigana, modifier = Modifier.padding(vertical = 8.dp))
                Text("Tap a sentence for its English.", color = InkDim, fontSize = 13.sp)
            }
            itemsIndexed(lv.lines) { i, line ->
                TCard(Modifier.fillMaxWidth().padding(vertical = 5.dp), onClick = { if (i in open) open.remove(i) else open.add(i) }) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        FuriText(line.jp, size = 20.sp, showFurigana = furigana, modifier = Modifier.weight(1f))
                        SpeakButton(line.jp)
                    }
                    if (i in open) {
                        Text(line.en, color = Accent, modifier = Modifier.padding(top = 6.dp))
                        line.note?.let { FuriText(it, size = 14.sp, color = InkDim, showFurigana = false, modifier = Modifier.padding(top = 4.dp)) }
                    }
                }
            }
            if (item.quiz.isNotEmpty()) {
                item { SectionTitle("Did you get it?") }
                itemsIndexed(item.quiz) { qi, q ->
                    val choices = remember(qi) { q.drop(1).shuffled() }
                    TCard(Modifier.fillMaxWidth().padding(vertical = 5.dp)) {
                        Text(q[0], fontWeight = FontWeight.SemiBold)
                        Spacer(Modifier.height(6.dp))
                        val picked = answers[qi]
                        for (c in choices) {
                            val color = when {
                                picked == null -> null
                                c == q[1] -> Green
                                c == picked -> Red
                                else -> null
                            }
                            ChoiceButton(c, color, enabled = picked == null, fontSize = 15) { answers[qi] = c }
                        }
                    }
                }
            }
            if (item.sources.isNotEmpty()) {
                item {
                    SectionTitle("Sources")
                    for (s in item.sources) {
                        Text(
                            s.name, color = Accent,
                            modifier = Modifier.padding(vertical = 4.dp).clickable {
                                ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(s.url)))
                            },
                        )
                    }
                }
            }
        }
    }
}
