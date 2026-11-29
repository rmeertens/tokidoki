package com.tokidoki.app.ui.screens

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tokidoki.app.ui.components.ChipRow
import com.tokidoki.app.ui.components.FuriText
import com.tokidoki.app.ui.components.LocalDeps
import com.tokidoki.app.ui.components.RoundDone
import com.tokidoki.app.ui.components.Screen
import com.tokidoki.app.ui.components.SpeakButton
import com.tokidoki.app.ui.components.TCard
import com.tokidoki.app.ui.theme.Accent
import com.tokidoki.app.ui.theme.Green
import com.tokidoki.app.ui.theme.InkDim
import com.tokidoki.app.ui.theme.Red

@Composable
fun ParticlesScreen(onBack: () -> Unit) {
    val deps = LocalDeps.current
    val data = deps.repo.particles
    var level by rememberSaveable { mutableStateOf("N5") }
    var round by remember { mutableIntStateOf(0) }
    val pool = remember(level) { if (level == "All") data.items else data.items.filter { it.level == level } }
    val cards = remember(level, round) { deps.srs.order(pool, { "particle_${it.id}" }, 15) }
    var index by remember(level, round) { mutableIntStateOf(0) }
    var score by remember(level, round) { mutableIntStateOf(0) }
    var picked by remember(level, round, index) { mutableStateOf<String?>(null) }

    Screen("Particles", onBack) { pad ->
        if (index >= cards.size) {
            Box(Modifier.padding(pad)) { RoundDone(score, cards.size, { round++ }, onBack) }
            return@Screen
        }
        val q = cards[index]
        val choices = remember(level, round, index) {
            val wrong = data.distractors[q.particle].orEmpty().filter { it != q.particle }.shuffled().take(3)
            (wrong + q.particle).shuffled()
        }
        Column(Modifier.fillMaxSize().padding(pad).padding(16.dp).verticalScroll(rememberScrollState())) {
            ChipRow(listOf("N5", "N4", "N3", "All"), level, { level = it })
            Spacer(Modifier.height(8.dp))
            Text("${index + 1} / ${cards.size}", color = InkDim)
            Spacer(Modifier.height(8.dp))
            TCard(Modifier.fillMaxWidth()) {
                val blank = picked?.let { "【${q.particle}】" } ?: "（　）"
                FuriText(q.before + blank + q.after, size = 24.sp)
                Spacer(Modifier.height(8.dp))
                Text(q.en, color = InkDim, fontSize = 15.sp)
                if (picked != null) SpeakButton(q.before + q.particle + q.after)
            }
            Spacer(Modifier.height(12.dp))
            for (c in choices) {
                val color = when {
                    picked == null -> null
                    c == q.particle -> Green
                    c == picked -> Red
                    else -> null
                }
                val ro = data.romaji[c]?.let { "  ($it)" } ?: ""
                ChoiceButton(c + ro, color, enabled = picked == null) {
                    picked = c
                    val ok = c == q.particle
                    if (ok) score++
                    deps.srs.grade("particle_${q.id}", ok)
                }
            }
            if (picked != null) {
                Spacer(Modifier.height(8.dp))
                Text(if (picked == q.particle) "✓ Correct" else "✗ It's ${q.particle}", color = if (picked == q.particle) Green else Red, fontWeight = FontWeight.Bold, fontSize = 18.sp)
                data.explanations[q.particle]?.let { Text(it, modifier = Modifier.padding(vertical = 6.dp), color = Accent) }
                Button(onClick = { index++ }, modifier = Modifier.fillMaxWidth().height(52.dp)) { Text("Next") }
            }
        }
    }
}
