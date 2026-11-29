package com.tokidoki.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.unit.dp

// The website's palette (style.css :root)
val Bg = Color(0xFFF6F0E4)
val Card = Color(0xFFFFFAF1)
val InputBg = Color(0xFFEFE5D3)
val Ink = Color(0xFF2B2320)
val InkDim = Color(0xFF6C5D53)
val InkMuted = Color(0xFFA3928A)
val Border = Color(0xFFE5D6BF)
val Accent = Color(0xFF3A57A6)
val Salmon = Color(0xFFE8643F)
val HeroBg = Color(0xFFE1EEE4)
val Green = Color(0xFF00A383)
val Red = Color(0xFFE74C3C)
val Orange = Color(0xFFE0822A)
val Blue = Color(0xFF4A90D9)
val Counter = Color(0xFFD6A466)

fun levelColor(level: String): Color = when (level.uppercase()) {
    "N5" -> Green
    "N4" -> Blue
    "N3" -> Orange
    "N2" -> Salmon
    else -> Red
}

private val colors = lightColorScheme(
    primary = Accent,
    onPrimary = Color.White,
    secondary = Salmon,
    onSecondary = Color.White,
    tertiary = Green,
    background = Bg,
    onBackground = Ink,
    surface = Card,
    onSurface = Ink,
    surfaceVariant = InputBg,
    onSurfaceVariant = InkDim,
    surfaceContainer = Card,
    surfaceContainerLow = Card,
    surfaceContainerHigh = Card,
    surfaceContainerHighest = InputBg,
    outline = Border,
    outlineVariant = Border,
    error = Red,
)

@Composable
fun TokidokiTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = colors,
        shapes = Shapes(
            small = RoundedCornerShape(9.dp),
            medium = RoundedCornerShape(14.dp),
            large = RoundedCornerShape(18.dp),
        ),
        content = content,
    )
}
