package com.tokidoki.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.LastBaseline
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tokidoki.app.data.Furigana
import com.tokidoki.app.ui.theme.InkDim
import com.tokidoki.app.ui.theme.Ink

/**
 * Japanese text with furigana above the kanji. Plain stretches are split into
 * single characters so lines wrap anywhere, as Japanese does.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun FuriText(
    markup: String,
    modifier: Modifier = Modifier,
    size: TextUnit = 20.sp,
    showFurigana: Boolean = true,
    color: Color = Ink,
    weight: FontWeight = FontWeight.Normal,
    center: Boolean = false,
) {
    FlowRow(
        modifier = modifier,
        horizontalArrangement = if (center) Arrangement.Center else Arrangement.Start,
        verticalArrangement = Arrangement.Bottom,
    ) {
        for (piece in Furigana.parse(markup)) {
            if (piece.ruby != null) {
                Ruby(piece.base, piece.ruby, size, showFurigana, color, weight, Modifier.alignBy(LastBaseline))
            } else {
                for (ch in splitGraphemes(piece.base)) Ruby(ch, null, size, showFurigana, color, weight, Modifier.alignBy(LastBaseline))
            }
        }
    }
}

@Composable
private fun Ruby(base: String, ruby: String?, size: TextUnit, show: Boolean, color: Color, weight: FontWeight, modifier: Modifier) {
    Column(modifier, horizontalAlignment = Alignment.CenterHorizontally) {
        if (show) {
            Text(
                ruby ?: " ",
                fontSize = size * 0.5f,
                lineHeight = size * 0.6f,
                color = if (ruby != null) InkDim else Color.Transparent,
                maxLines = 1,
                softWrap = false,
                textAlign = TextAlign.Center,
            )
        }
        Text(base, fontSize = size, lineHeight = size * 1.3f, color = color, fontWeight = weight, softWrap = false, maxLines = 1)
    }
}

/** One clickable word of a story: furigana on top, highlighted when selected, underlined for grammar. */
@Composable
fun FuriWord(
    markup: String,
    onClick: (() -> Unit)?,
    size: TextUnit = 20.sp,
    showFurigana: Boolean = true,
    highlight: Color = Color.Transparent,
    underline: Color = Color.Transparent,
) {
    val m = Modifier
        .padding(horizontal = 1.dp, vertical = 2.dp)
        .background(highlight, RoundedCornerShape(4.dp))
        .drawBehind {
            if (underline != Color.Transparent) {
                val y = this.size.height - 1.5.dp.toPx()
                drawLine(underline, Offset(0f, y), Offset(this.size.width, y), strokeWidth = 3.dp.toPx())
            }
        }
        .let { if (onClick != null) it.clickable(onClick = onClick) else it }
        .padding(bottom = 3.dp)
    FuriText(markup, modifier = m, size = size, showFurigana = showFurigana)
}

private fun splitGraphemes(s: String): List<String> {
    val out = mutableListOf<String>()
    var i = 0
    while (i < s.length) {
        val cp = s.codePointAt(i)
        var end = i + Character.charCount(cp)
        // keep combining marks / variation selectors / ZWJ sequences with their base
        while (end < s.length) {
            val next = s.codePointAt(end)
            val t = Character.getType(next)
            if (t == Character.NON_SPACING_MARK.toInt() || t == Character.ENCLOSING_MARK.toInt() ||
                next in 0xFE00..0xFE0F || next == 0x200D || next in 0x1F3FB..0x1F3FF
            ) {
                end += Character.charCount(next)
                if (next == 0x200D && end < s.length) end += Character.charCount(s.codePointAt(end))
            } else break
        }
        out += s.substring(i, end)
        i = end
    }
    return out
}
