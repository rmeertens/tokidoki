package com.tokidoki.app.data

/** Text with {漢字|かんじ} furigana markup, split into plain text and ruby pieces. */
object Furigana {
    data class Piece(val base: String, val ruby: String?)

    private val pattern = Regex("""\{([^|}]+)\|([^}]+)\}""")

    fun parse(markup: String): List<Piece> {
        val out = mutableListOf<Piece>()
        var i = 0
        for (m in pattern.findAll(markup)) {
            if (m.range.first > i) out += Piece(markup.substring(i, m.range.first), null)
            out += Piece(m.groupValues[1], m.groupValues[2])
            i = m.range.last + 1
        }
        if (i < markup.length) out += Piece(markup.substring(i), null)
        return out
    }

    fun plain(markup: String): String = pattern.replace(markup) { it.groupValues[1] }
    fun reading(markup: String): String = pattern.replace(markup) { it.groupValues[2] }
}
