package com.tokidoki.app.ui.screens

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tokidoki.app.data.Furigana
import com.tokidoki.app.ui.components.FuriText
import com.tokidoki.app.ui.components.ListRow
import com.tokidoki.app.ui.components.LocalDeps
import com.tokidoki.app.ui.components.Screen
import com.tokidoki.app.ui.components.SectionTitle
import com.tokidoki.app.ui.components.SpeakButton
import com.tokidoki.app.ui.components.TCard
import com.tokidoki.app.ui.theme.Accent
import com.tokidoki.app.ui.theme.InkDim
import com.tokidoki.app.ui.theme.Salmon

@Composable
fun PhraseCategoriesScreen(onBack: () -> Unit, open: (String) -> Unit) {
    val data = LocalDeps.current.repo.phrases
    Screen("Phrases", onBack) { pad ->
        LazyColumn(Modifier.fillMaxSize().padding(pad), contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 24.dp)) {
            for (g in data.groups) {
                item(key = g.id) { SectionTitle(g.title) }
                items(data.categories.filter { it.group == g.id }, key = { it.id }) { c ->
                    ListRow("${c.emoji}  ${c.titleEn}", Furigana.plain(c.title), trailing = "${c.phrases.size}") { open(c.id) }
                }
            }
        }
    }
}

@Composable
fun PhraseCategoryScreen(id: String, onBack: () -> Unit) {
    val c = LocalDeps.current.repo.phrases.categories.first { it.id == id }
    var furigana by rememberSaveable { mutableStateOf(true) }
    Screen(c.titleEn, onBack, actions = {
        TextButton(onClick = { furigana = !furigana }) { Text(if (furigana) "あ✓" else "あ") }
    }) { pad ->
        LazyColumn(Modifier.fillMaxSize().padding(pad), contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 32.dp)) {
            item {
                Text(c.emoji, fontSize = 44.sp)
                FuriText(c.title, size = 24.sp, weight = FontWeight.Bold, showFurigana = furigana, modifier = Modifier.padding(vertical = 6.dp))
                Text(c.blurb, color = InkDim)
            }
            items(c.phrases) { p ->
                TCard(Modifier.fillMaxWidth().padding(vertical = 5.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        FuriText(p.jp, size = 21.sp, showFurigana = furigana, modifier = Modifier.weight(1f))
                        SpeakButton(p.jp)
                    }
                    Text(p.en, fontWeight = FontWeight.SemiBold, color = Accent, modifier = Modifier.padding(top = 4.dp))
                    if (p.note.isNotBlank()) Text(p.note, color = InkDim, fontSize = 14.sp, modifier = Modifier.padding(top = 4.dp))
                }
            }
            c.story?.let { st ->
                item {
                    SectionTitle("Story · ${st.titleEn}")
                    FuriText(st.title, size = 20.sp, weight = FontWeight.Bold, showFurigana = furigana)
                }
                items(st.lines) { l ->
                    Row(Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
                        Text(l.who, color = Salmon, fontWeight = FontWeight.Bold, modifier = Modifier.width(64.dp).padding(top = if (furigana) 10.dp else 0.dp))
                        Column(Modifier.weight(1f)) {
                            FuriText(l.jp, size = 18.sp, showFurigana = furigana)
                            Text(l.en, color = InkDim, fontSize = 13.sp)
                        }
                        SpeakButton(l.jp)
                    }
                }
            }
        }
    }
}

@Composable
fun TouristScreen(onBack: () -> Unit) {
    val sections = LocalDeps.current.repo.phrases.tourist
    Screen("Japanese for tourists", onBack) { pad ->
        LazyColumn(Modifier.fillMaxSize().padding(pad), contentPadding = PaddingValues(16.dp, 0.dp, 16.dp, 32.dp)) {
            for (s in sections) {
                item(key = s.id) {
                    SectionTitle(s.title)
                    Text(s.intro, color = InkDim, fontSize = 14.sp, modifier = Modifier.padding(bottom = 6.dp))
                }
                items(s.items) { i ->
                    TCard(Modifier.fillMaxWidth().padding(vertical = 5.dp)) {
                        if (i.who == "staff") Text(if (i.answers.isEmpty()) "You'll hear" else "You'll be asked", color = InkDim, fontSize = 12.sp)
                        TouristLine(i, 22)
                        if (i.note.isNotBlank()) Text(i.note, color = InkDim, fontSize = 14.sp, modifier = Modifier.padding(top = 4.dp))
                        if (i.answers.isNotEmpty()) {
                            Text("Answer", color = InkDim, fontSize = 12.sp, modifier = Modifier.padding(top = 10.dp))
                            for (a in i.answers) TouristLine(a, 18)
                            if (i.answerNote.isNotBlank()) Text(i.answerNote, color = InkDim, fontSize = 14.sp, modifier = Modifier.padding(top = 4.dp))
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun TouristLine(i: com.tokidoki.app.data.TouristItem, size: Int) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            FuriText(i.jp, size = size.sp)
            Text(i.ro, color = Salmon, fontWeight = FontWeight.SemiBold)
            Text(i.en, fontWeight = FontWeight.SemiBold, color = Accent)
        }
        SpeakButton(i.jp)
    }
}
