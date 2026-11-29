package com.tokidoki.app.ui.screens

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Info
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tokidoki.app.data.ConjCard
import com.tokidoki.app.ui.components.GradeButtons
import com.tokidoki.app.ui.components.LevelBadge
import com.tokidoki.app.ui.components.LocalDeps
import com.tokidoki.app.ui.components.ProgressLine
import com.tokidoki.app.ui.components.RoundDone
import com.tokidoki.app.ui.components.Screen
import com.tokidoki.app.ui.components.SectionTitle
import com.tokidoki.app.ui.components.TCard
import com.tokidoki.app.ui.theme.Green
import com.tokidoki.app.ui.theme.InkDim
import com.tokidoki.app.ui.theme.Red
import com.tokidoki.app.ui.theme.levelColor

@Composable
fun ConjChunksScreen(kind: String, onBack: () -> Unit, openChunk: (String) -> Unit) {
    val deps = LocalDeps.current
    val data = deps.repo.conjugation
    val chunks = if (kind == "adjs") data.adjChunks else data.verbChunks
    Screen(if (kind == "adjs") "Adjectives" else "Verbs", onBack) { pad ->
        LazyColumn(Modifier.fillMaxSize().padding(pad), contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 24.dp)) {
            val groups = chunks.groupBy { if (it.more) "More forms" else it.level }
            for ((group, list) in groups) {
                item { SectionTitle(group) }
                items(list, key = { it.id }) { ch ->
                    val (done, total) = deps.srs.progress(ch.cards.map { it.id })
                    TCard(Modifier.fillMaxWidth().padding(vertical = 4.dp), onClick = { openChunk(ch.id) }) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            LevelBadge(ch.level)
                            Spacer(Modifier.width(8.dp))
                            Text(ch.title, fontWeight = FontWeight.SemiBold, fontSize = 16.sp)
                        }
                        Text(ch.sub, color = InkDim, fontSize = 13.sp, modifier = Modifier.padding(top = 2.dp))
                        if (ch.newForms.isNotEmpty()) {
                            Text(
                                "New: " + ch.newForms.mapNotNull { deps.repo.form(it)?.let { f -> "${f.name} ${f.nameJp}" } }.joinToString(" · "),
                                color = levelColor(ch.level), fontSize = 12.sp, modifier = Modifier.padding(top = 4.dp),
                            )
                        }
                        Spacer(Modifier.height(8.dp))
                        ProgressLine(done, total)
                    }
                }
            }
        }
    }
}

private fun norm(s: String) = s.trim().replace(" ", "").replace("　", "").replace("。", "")

@Composable
fun ConjDrillScreen(kind: String, chunkId: String, onBack: () -> Unit) {
    val deps = LocalDeps.current
    val data = deps.repo.conjugation
    val chunk = (if (kind == "adjs") data.adjChunks else data.verbChunks).first { it.id == chunkId }
    var round by remember { mutableIntStateOf(0) }
    val cards = remember(round) { deps.srs.order(chunk.cards, ConjCard::id, 20) }
    var index by remember(round) { mutableIntStateOf(0) }
    var good by remember(round) { mutableIntStateOf(0) }
    var answer by remember(round, index) { mutableStateOf("") }
    var result by remember(round, index) { mutableStateOf<Boolean?>(null) }
    var revealed by remember(round, index) { mutableStateOf(false) }
    var info by remember { mutableStateOf<String?>(null) }

    Screen(chunk.title, onBack) { pad ->
        if (index >= cards.size) {
            Column(Modifier.padding(pad)) { RoundDone(good, cards.size, { round++ }, onBack) }
            return@Screen
        }
        val card = cards[index]
        val form = deps.repo.form(card.form)
        fun next(ok: Boolean) {
            deps.srs.grade(card.id, ok)
            if (ok) good++
            index++
        }
        Column(Modifier.fillMaxSize().padding(pad).padding(16.dp).verticalScroll(rememberScrollState())) {
            Text("${index + 1} / ${cards.size}", color = InkDim)
            Spacer(Modifier.height(8.dp))
            TCard(Modifier.fillMaxWidth()) {
                Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(card.word, fontSize = 44.sp)
                    if (card.word != card.reading) Text(card.reading, fontSize = 16.sp, color = InkDim)
                    Text(card.meaning, fontSize = 16.sp, modifier = Modifier.padding(top = 4.dp))
                    Text(typeLabel(card.type), fontSize = 12.sp, color = InkDim, modifier = Modifier.padding(top = 2.dp))
                    Spacer(Modifier.height(16.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("→ ${form?.name ?: card.form}  ${form?.nameJp ?: ""}", fontSize = 20.sp, fontWeight = FontWeight.Bold, color = com.tokidoki.app.ui.theme.Accent)
                        if (form != null) IconButton(onClick = { info = card.form }) { Icon(Icons.Outlined.Info, "How to make it") }
                    }
                    if (form != null) Text(form.hint, color = InkDim, fontSize = 14.sp)
                }
            }
            Spacer(Modifier.height(16.dp))
            val check = {
                if (result == null && answer.isNotBlank()) {
                    result = card.answers.any { norm(it) == norm(answer) }
                    deps.speaker.speak(card.answers.last())
                }
            }
            OutlinedTextField(
                value = answer,
                onValueChange = { if (result == null) answer = it },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true,
                label = { Text("Type the answer in Japanese") },
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done),
                keyboardActions = KeyboardActions(onDone = { check() }),
            )
            Spacer(Modifier.height(12.dp))
            when {
                result != null -> {
                    val ok = result == true
                    Text(if (ok) "✓ Correct" else "✗ Not quite", color = if (ok) Green else Red, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                    Text(card.answers.joinToString("  ·  "), fontSize = 24.sp, modifier = Modifier.padding(vertical = 8.dp))
                    Button(onClick = { next(ok) }, modifier = Modifier.fillMaxWidth().height(52.dp)) { Text("Next") }
                }
                revealed -> {
                    Text(card.answers.joinToString("  ·  "), fontSize = 24.sp, modifier = Modifier.padding(vertical = 8.dp))
                    Text("Did you know it?", color = InkDim)
                    Spacer(Modifier.height(8.dp))
                    GradeButtons(onAgain = { next(false) }, onGood = { next(true) })
                }
                else -> Row {
                    Button(onClick = check, modifier = Modifier.weight(1f).height(52.dp), enabled = answer.isNotBlank()) { Text("Check") }
                    Spacer(Modifier.width(12.dp))
                    OutlinedButton(onClick = { revealed = true; deps.speaker.speak(card.answers.last()) }, modifier = Modifier.weight(1f).height(52.dp)) { Text("Show answer") }
                }
            }
        }
    }
    info?.let { id ->
        val f = deps.repo.form(id)
        if (f != null) AlertDialog(
            onDismissRequest = { info = null },
            confirmButton = { TextButton(onClick = { info = null }) { Text("Close") } },
            title = { Text("${f.name} ${f.nameJp}") },
            text = { Text(f.explanation, modifier = Modifier.verticalScroll(rememberScrollState()), textAlign = TextAlign.Start) },
        )
    }
}

private fun typeLabel(t: String) = when (t) {
    "u" -> "u-verb (godan)"
    "ru" -> "ru-verb (ichidan)"
    "irregular" -> "irregular verb"
    "i-adj" -> "い-adjective"
    "na-adj" -> "な-adjective"
    else -> t
}
