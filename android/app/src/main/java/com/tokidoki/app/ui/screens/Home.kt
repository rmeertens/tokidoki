package com.tokidoki.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AccountCircle
import androidx.compose.material.icons.outlined.BarChart
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tokidoki.app.ui.components.LocalDeps
import com.tokidoki.app.ui.components.Screen
import com.tokidoki.app.ui.components.SectionTitle
import com.tokidoki.app.ui.components.TCard
import com.tokidoki.app.ui.theme.HeroBg
import com.tokidoki.app.ui.theme.InkDim
import com.tokidoki.app.ui.theme.Salmon

data class Tile(val emoji: String, val title: String, val sub: String, val route: String)

val HOME_SECTIONS = listOf(
    "Conjugation" to listOf(
        Tile("🏃", "Verbs", "Conjugation drills · N5–N3", "conj/verbs"),
        Tile("🌸", "Adjectives", "い & な adjective drills", "conj/adjs"),
    ),
    "Grammar" to listOf(
        Tile("📝", "Sentences", "Translate full Japanese sentences", "sentences"),
        Tile("🧩", "Particles", "は, が, を, に, で & more", "particles"),
    ),
    "Reading" to listOf(
        Tile("📖", "Stories", "Graded N5–N3 reading · tap words", "stories"),
        Tile("📰", "News", "Today's news at N5, N4 & N3", "news"),
        Tile("😂", "Memes & Jokes", "Puns, slang & anime lines", "memes"),
    ),
    "Phrases & Culture" to listOf(
        Tile("💬", "Phrases", "35 topics — first dates to anime", "phrases"),
        Tile("🧳", "For Tourists", "The phrases you need on a trip", "tourist"),
    ),
    "Kana & Kanji" to listOf(
        Tile("あ", "Kana", "Hiragana & katakana chart + quiz", "kana"),
        Tile("漢", "Kanji Quiz", "JLPT flashcards, either direction", "kanji"),
    ),
    "Words" to listOf(
        Tile("📚", "Vocabulary", "JLPT N5–N3 words, tap to reveal", "vocab"),
    ),
)

@Composable
fun HomeScreen(open: (String) -> Unit) {
    val srs = LocalDeps.current.srs
    Screen(
        title = "Tokidoki",
        onBack = null,
        actions = {
            IconButton(onClick = { open("progress") }) { Icon(Icons.Outlined.BarChart, contentDescription = "Progress") }
            IconButton(onClick = { open("account") }) { Icon(Icons.Outlined.AccountCircle, contentDescription = "Account") }
        },
    ) { pad ->
        LazyVerticalGrid(
            columns = GridCells.Adaptive(160.dp),
            modifier = Modifier.fillMaxSize().padding(pad),
            contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 16.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item(span = { GridItemSpan(maxLineSpan) }) { LocalDeps.current.sync.changes; Hero(srs.reviewsToday) }
            for ((section, tiles) in HOME_SECTIONS) {
                item(span = { GridItemSpan(maxLineSpan) }) { SectionTitle(section, Modifier.padding(start = 4.dp)) }
                items(tiles, key = { it.route }) { t ->
                    TCard(Modifier.fillMaxWidth().height(132.dp), onClick = { open(t.route) }) {
                        Text(t.emoji, fontSize = 28.sp)
                        Spacer(Modifier.height(6.dp))
                        Text(t.title, fontWeight = FontWeight.Bold, fontSize = 16.sp)
                        Text(t.sub, color = InkDim, fontSize = 12.sp, lineHeight = 15.sp)
                    }
                }
            }
            item(span = { GridItemSpan(maxLineSpan) }) { Spacer(Modifier.height(24.dp)) }
        }
    }
}

@Composable
private fun Hero(reviewsToday: Int) {
    Box(
        Modifier
            .fillMaxWidth()
            .background(HeroBg, RoundedCornerShape(18.dp))
            .padding(20.dp)
    ) {
        Column {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(44.dp).background(Salmon, RoundedCornerShape(12.dp)), contentAlignment = Alignment.Center) {
                    Text("寿", color = androidx.compose.ui.graphics.Color.White, fontSize = 24.sp, fontWeight = FontWeight.Bold)
                }
                Spacer(Modifier.width(12.dp))
                Column {
                    Text("回転寿司 · Japanese practice", color = InkDim, fontSize = 12.sp)
                    Text("Japanese, served one plate at a time.", fontWeight = FontWeight.Bold, fontSize = 18.sp)
                }
            }
            Spacer(Modifier.height(10.dp))
            Text(
                "Drills with spaced repetition. Grab whatever comes past — verbs, kana, kanji, particles.",
                color = InkDim, fontSize = 14.sp,
            )
            if (reviewsToday > 0) {
                Spacer(Modifier.height(8.dp))
                Text("🔥 $reviewsToday cards reviewed today", fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
            }
        }
    }
}
