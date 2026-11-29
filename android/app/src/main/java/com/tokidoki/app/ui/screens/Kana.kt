package com.tokidoki.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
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
import androidx.compose.material3.Button
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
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
import com.tokidoki.app.data.Kana
import com.tokidoki.app.ui.components.ChipRow
import com.tokidoki.app.ui.components.LocalDeps
import com.tokidoki.app.ui.components.RoundDone
import com.tokidoki.app.ui.components.Screen
import com.tokidoki.app.ui.theme.Border
import com.tokidoki.app.ui.theme.Card
import com.tokidoki.app.ui.theme.Green
import com.tokidoki.app.ui.theme.InkDim
import com.tokidoki.app.ui.theme.Red

@Composable
fun KanaScreen(onBack: () -> Unit, openQuiz: (String) -> Unit) {
    val deps = LocalDeps.current
    var script by rememberSaveable { mutableStateOf("hiragana") }
    val list = if (script == "hiragana") deps.repo.kana.hiragana else deps.repo.kana.katakana
    Screen("Kana", onBack) { pad ->
        LazyVerticalGrid(
            columns = GridCells.Fixed(5),
            modifier = Modifier.fillMaxSize().padding(pad),
            contentPadding = androidx.compose.foundation.layout.PaddingValues(16.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            item(span = { GridItemSpan(maxLineSpan) }) {
                Column {
                    ChipRow(listOf("hiragana", "katakana"), script, { script = it }, label = { if (it == "hiragana") "Hiragana ひらがな" else "Katakana カタカナ" })
                    Spacer(Modifier.height(8.dp))
                    Button(onClick = { openQuiz(script) }, modifier = Modifier.fillMaxWidth().height(48.dp)) { Text("Start quiz") }
                    Spacer(Modifier.height(4.dp))
                    Text("Tap a kana to hear it.", color = InkDim, fontSize = 13.sp)
                }
            }
            items(list, key = { it.kana }) { k ->
                Column(
                    Modifier
                        .aspectRatio(1f)
                        .background(Card, RoundedCornerShape(10.dp))
                        .border(1.dp, Border, RoundedCornerShape(10.dp))
                        .clickable { deps.speaker.speak(k.kana) },
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text(k.kana, fontSize = 24.sp)
                    Text(k.romaji, fontSize = 11.sp, color = InkDim)
                }
            }
        }
    }
}

@Composable
fun KanaQuizScreen(script: String, onBack: () -> Unit) {
    val deps = LocalDeps.current
    val all = if (script == "katakana") deps.repo.kana.katakana else deps.repo.kana.hiragana
    var round by remember { mutableIntStateOf(0) }
    val cards = remember(round) { deps.srs.order(all, { "kana_${script}_${it.kana}" }, 20) }
    var index by remember(round) { mutableIntStateOf(0) }
    var score by remember(round) { mutableIntStateOf(0) }
    var picked by remember(round, index) { mutableStateOf<String?>(null) }

    Screen(if (script == "katakana") "Katakana quiz" else "Hiragana quiz", onBack) { pad ->
        if (index >= cards.size) {
            Box(Modifier.padding(pad)) { RoundDone(score, cards.size, { round++ }, onBack) }
            return@Screen
        }
        val card = cards[index]
        val choices = remember(round, index) {
            (all.filter { it.romaji != card.romaji }.shuffled().take(3) + card).shuffled()
        }
        Column(Modifier.fillMaxSize().padding(pad).padding(20.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text("${index + 1} / ${cards.size}", color = InkDim)
            Spacer(Modifier.height(24.dp))
            Text(card.kana, fontSize = 96.sp, fontWeight = FontWeight.Medium)
            Spacer(Modifier.height(24.dp))
            for (c in choices) {
                val color = when {
                    picked == null -> null
                    c.romaji == card.romaji -> Green
                    c.romaji == picked -> Red
                    else -> null
                }
                ChoiceButton(c.romaji, color, enabled = picked == null) {
                    picked = c.romaji
                    val good = c.romaji == card.romaji
                    if (good) score++
                    deps.srs.grade("kana_${script}_${card.kana}", good)
                    deps.speaker.speak(card.kana)
                }
            }
            if (picked != null) {
                Spacer(Modifier.height(16.dp))
                Button(onClick = { index++ }, modifier = Modifier.fillMaxWidth().height(52.dp)) { Text("Next") }
            }
        }
    }
}

@Composable
fun ChoiceButton(text: String, color: Color?, enabled: Boolean, fontSize: Int = 20, onClick: () -> Unit) {
    OutlinedButton(
        onClick = onClick,
        enabled = enabled,
        modifier = Modifier.fillMaxWidth().padding(vertical = 5.dp).height(56.dp),
        colors = androidx.compose.material3.ButtonDefaults.outlinedButtonColors(
            containerColor = color?.copy(alpha = 0.18f) ?: Card,
            disabledContainerColor = color?.copy(alpha = 0.18f) ?: Card,
            contentColor = MaterialThemeInk,
            disabledContentColor = MaterialThemeInk,
        ),
        border = androidx.compose.foundation.BorderStroke(if (color != null) 2.dp else 1.dp, color ?: Border),
    ) { Text(text, fontSize = fontSize.sp) }
}

private val MaterialThemeInk = com.tokidoki.app.ui.theme.Ink
