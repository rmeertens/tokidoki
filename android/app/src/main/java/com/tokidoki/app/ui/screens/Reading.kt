package com.tokidoki.app.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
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
import androidx.compose.material3.AssistChip
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tokidoki.app.data.Furigana
import com.tokidoki.app.data.GrammarPoint
import com.tokidoki.app.data.Story
import com.tokidoki.app.data.StorySentence
import com.tokidoki.app.ui.components.ChipRow
import com.tokidoki.app.ui.components.FuriText
import com.tokidoki.app.ui.components.FuriWord
import com.tokidoki.app.ui.components.LevelBadge
import com.tokidoki.app.ui.components.ListRow
import com.tokidoki.app.ui.components.LocalDeps
import com.tokidoki.app.ui.components.Screen
import com.tokidoki.app.ui.components.SectionTitle
import com.tokidoki.app.ui.components.SpeakButton
import com.tokidoki.app.ui.components.TCard
import com.tokidoki.app.ui.theme.Accent
import com.tokidoki.app.ui.theme.Green
import com.tokidoki.app.ui.theme.InkDim
import com.tokidoki.app.ui.theme.Orange

@Composable
fun StoryListScreen(memes: Boolean, onBack: () -> Unit, open: (String) -> Unit) {
    val deps = LocalDeps.current
    val reading = deps.repo.reading
    var size by rememberSaveable { mutableStateOf("long") }
    val list = if (memes) reading.memes.filter { it.size == size } else reading.stories
    Screen(if (memes) "Memes & Jokes" else "Stories", onBack) { pad ->
        LazyColumn(Modifier.fillMaxSize().padding(pad), contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 24.dp)) {
            if (memes) item {
                ChipRow(listOf("long", "short"), size, { size = it }, label = { if (it == "long") "Stories & memes" else "One-liners" })
            }
            for ((level, items) in list.groupBy { it.level }) {
                item { SectionTitle(level) }
                items(items, key = { it.id }) { s ->
                    ListRow(
                        title = (s.emoji?.let { "$it  " } ?: "") + Furigana.plain(s.title),
                        sub = s.titleEn,
                        level = s.level,
                        trailing = "${s.sentences.size} lines",
                    ) { open(s.id) }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun StoryReaderScreen(id: String, onBack: () -> Unit) {
    val deps = LocalDeps.current
    val reading = deps.repo.reading
    val story: Story = (reading.stories + reading.memes).first { it.id == id }
    var furigana by rememberSaveable { mutableStateOf(true) }
    var english by rememberSaveable { mutableStateOf(false) }
    var word by remember { mutableStateOf<Pair<String, String>?>(null) }
    var grammar by remember { mutableStateOf<Pair<Int, Int>?>(null) }

    Screen(Furigana.plain(story.title), onBack, actions = {
        TextButton(onClick = { furigana = !furigana }) { Text(if (furigana) "あ✓" else "あ") }
        TextButton(onClick = { english = !english }) { Text(if (english) "EN✓" else "EN") }
    }) { pad ->
        LazyColumn(Modifier.fillMaxSize().padding(pad), contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 32.dp)) {
            item {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    LevelBadge(story.level)
                    Spacer(Modifier.padding(4.dp))
                    Text(story.titleEn, color = InkDim)
                }
                story.emoji?.let { Text(it, fontSize = 48.sp, modifier = Modifier.padding(top = 8.dp)) }
                FuriText(story.title, size = 26.sp, weight = FontWeight.Bold, showFurigana = furigana, modifier = Modifier.padding(vertical = 8.dp))
                Text("Tap a word for its meaning, a grammar chip to see where it's used.", color = InkDim, fontSize = 13.sp)
                Spacer(Modifier.height(8.dp))
            }
            itemsIndexed(story.sentences) { si, s ->
                val marked = grammar?.takeIf { it.first == si }?.let { (_, gi) -> tokensFor(s, gi) } ?: emptySet()
                TCard(Modifier.fillMaxWidth().padding(vertical = 5.dp)) {
                    FlowRow(verticalArrangement = Arrangement.Bottom) {
                        s.tokens.forEachIndexed { ti, tok ->
                            FuriWord(
                                tok.t,
                                onClick = tok.k?.let { k -> { word = tok.t to k } },
                                size = 21.sp,
                                showFurigana = furigana,
                                underline = if (ti in marked) Green else Color.Transparent,
                            )
                        }
                    }
                    if (english) Text(s.en, color = InkDim, modifier = Modifier.padding(top = 6.dp))
                    else Text("Show English", color = Accent, fontSize = 13.sp, modifier = Modifier.padding(top = 6.dp).clickable { english = true })
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        FlowRow(Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            s.grammar.forEachIndexed { gi, g ->
                                val gp = reading.grammar[g.id] ?: return@forEachIndexed
                                AssistChip(
                                    onClick = { grammar = if (grammar == si to gi) null else si to gi },
                                    label = { Text(gp.title.substringBefore(" —").ifBlank { gp.title }, fontSize = 12.sp) },
                                )
                            }
                        }
                        SpeakButton(s.tokens.joinToString("") { it.t })
                    }
                    grammar?.takeIf { it.first == si }?.let { (_, gi) ->
                        reading.grammar[s.grammar[gi].id]?.let { GrammarBox(it) }
                    }
                }
            }
            story.punch?.let { p ->
                item {
                    TCard(Modifier.fillMaxWidth().padding(vertical = 8.dp)) {
                        Text("Why it's funny", fontWeight = FontWeight.Bold, color = Orange)
                        Spacer(Modifier.height(4.dp))
                        Text(p)
                    }
                }
            }
        }
    }
    word?.let { (shown, key) ->
        val g = reading.glossary[key]
        ModalBottomSheet(onDismissRequest = { word = null }) {
            Column(Modifier.fillMaxWidth().padding(24.dp, 0.dp, 24.dp, 32.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    FuriText(shown, size = 30.sp, modifier = Modifier.weight(1f))
                    SpeakButton(shown)
                }
                if (key != Furigana.plain(shown)) Text("Dictionary form: $key", color = InkDim, modifier = Modifier.padding(top = 4.dp))
                if (g != null) {
                    Text(g.r, fontSize = 18.sp, color = InkDim, modifier = Modifier.padding(top = 4.dp))
                    Text(g.m, fontSize = 20.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(top = 8.dp))
                    if (g.p.isNotBlank()) Text(g.p, color = InkDim, fontSize = 13.sp, modifier = Modifier.padding(top = 4.dp))
                }
            }
        }
    }
}

@Composable
fun GrammarBox(g: GrammarPoint) {
    Column(Modifier.padding(top = 8.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            LevelBadge(g.level)
            Spacer(Modifier.padding(3.dp))
            Text(g.title, fontWeight = FontWeight.Bold)
        }
        if (g.pattern.isNotBlank()) Text(g.pattern, color = Accent, modifier = Modifier.padding(top = 4.dp))
        if (g.note.isNotBlank()) Text(g.note, color = InkDim, fontSize = 14.sp, modifier = Modifier.padding(top = 4.dp))
    }
}

/** Which tokens the grammar point's snippet covers, by its place in the sentence's plain text. */
private fun tokensFor(s: StorySentence, gi: Int): Set<Int> {
    val snip = s.grammar.getOrNull(gi)?.snip ?: return emptySet()
    val plains = s.tokens.map { Furigana.plain(it.t) }
    val text = plains.joinToString("")
    val start = text.indexOf(snip).takeIf { it >= 0 } ?: return emptySet()
    val end = start + snip.length
    val out = mutableSetOf<Int>()
    var pos = 0
    plains.forEachIndexed { i, p ->
        if (pos < end && pos + p.length > start) out += i
        pos += p.length
    }
    return out
}
