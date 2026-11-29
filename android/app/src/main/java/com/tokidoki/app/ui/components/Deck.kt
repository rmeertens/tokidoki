package com.tokidoki.app.ui.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.tokidoki.app.ui.theme.Border
import com.tokidoki.app.ui.theme.InkDim

/**
 * A round of SRS flashcards: the front, "Show answer", the back, then
 * Again / Good. Due cards come first (see Srs.order).
 */
@Composable
fun <T> FlashcardRound(
    title: String,
    pool: List<T>,
    id: (T) -> String,
    onBack: () -> Unit,
    size: Int = 20,
    front: @Composable ColumnScope.(T) -> Unit,
    back: @Composable ColumnScope.(T) -> Unit,
) {
    val srs = LocalDeps.current.srs
    var round by remember { mutableIntStateOf(0) }
    val cards = remember(round) { srs.order(pool, id, size) }
    var index by remember(round) { mutableIntStateOf(0) }
    var good by remember(round) { mutableIntStateOf(0) }
    var shown by remember(round, index) { mutableStateOf(false) }

    Screen(title, onBack) { pad ->
        if (index >= cards.size) {
            Box(Modifier.padding(pad)) { RoundDone(good, cards.size, { round++ }, onBack) }
            return@Screen
        }
        val card = cards[index]
        Column(Modifier.fillMaxSize().padding(pad).padding(16.dp)) {
            Text("${index + 1} / ${cards.size}" + if (srs.isNew(id(card))) "  · new" else "", color = InkDim)
            Spacer(Modifier.height(8.dp))
            TCard(Modifier.fillMaxWidth().weight(1f)) {
                Column(
                    Modifier.fillMaxSize().verticalScroll(rememberScrollState()),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Spacer(Modifier.heightIn(min = 16.dp))
                    front(card)
                    if (shown) {
                        HorizontalDivider(Modifier.padding(vertical = 16.dp), color = Border)
                        back(card)
                    }
                }
            }
            Spacer(Modifier.height(16.dp))
            if (!shown) {
                Button(onClick = { shown = true }, modifier = Modifier.fillMaxWidth().height(52.dp)) { Text("Show answer") }
            } else {
                GradeButtons(
                    onAgain = { srs.grade(id(card), false); index++ },
                    onGood = { srs.grade(id(card), true); good++; index++ },
                )
            }
        }
    }
}
