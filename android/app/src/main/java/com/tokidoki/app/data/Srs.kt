package com.tokidoki.app.data

import android.content.Context
import org.json.JSONObject

/**
 * A small spaced-repetition store, like the website's: each card has an
 * interval in days and a due time. "Good" grows the interval, "Again" resets it.
 */
class Srs(context: Context) {
    private val prefs = context.getSharedPreferences("tokidoki_srs", Context.MODE_PRIVATE)
    private val stats = context.getSharedPreferences("tokidoki_stats", Context.MODE_PRIVATE)

    data class State(val interval: Double, val due: Long, val reps: Int)

    fun state(id: String): State? = prefs.getString(id, null)?.let {
        val o = JSONObject(it)
        State(o.optDouble("i", 0.0), o.optLong("d", 0L), o.optInt("r", 0))
    }

    fun isDue(id: String, now: Long = System.currentTimeMillis()): Boolean = state(id)?.let { it.due <= now } ?: false
    fun isNew(id: String): Boolean = !prefs.contains(id)
    fun isLearned(id: String): Boolean = (state(id)?.interval ?: 0.0) >= 1.0

    fun grade(id: String, good: Boolean) {
        val now = System.currentTimeMillis()
        val old = state(id)
        val interval = when {
            !good -> 0.0
            old == null || old.interval < 1.0 -> 1.0
            else -> old.interval * 2.5
        }
        val due = if (good) now + (interval * DAY).toLong() else now + 60_000L
        val o = JSONObject().put("i", interval).put("d", due).put("r", (old?.reps ?: 0) + 1)
        prefs.edit().putString(id, o.toString()).apply()
        val key = if (good) "good" else "again"
        stats.edit().putInt(key, stats.getInt(key, 0) + 1).putInt(today(), stats.getInt(today(), 0) + 1).apply()
    }

    /** Due cards first, then new ones, then the rest — up to [size]. */
    fun <T> order(cards: List<T>, id: (T) -> String, size: Int = 20): List<T> {
        val now = System.currentTimeMillis()
        val due = cards.filter { isDue(id(it), now) }.shuffled()
        val fresh = cards.filter { isNew(id(it)) }
        val rest = cards.filter { !isNew(id(it)) && !isDue(id(it), now) }.shuffled()
        return (due + fresh + rest).take(size)
    }

    fun progress(ids: List<String>): Pair<Int, Int> = ids.count { isLearned(it) } to ids.size

    val reviewsToday: Int get() = stats.getInt(today(), 0)
    val totalGood: Int get() = stats.getInt("good", 0)
    val totalAgain: Int get() = stats.getInt("again", 0)

    fun reset() {
        prefs.edit().clear().apply()
        stats.edit().clear().apply()
    }

    private fun today(): String = "day_" + (System.currentTimeMillis() / DAY)

    companion object {
        private const val DAY = 86_400_000.0
    }
}
