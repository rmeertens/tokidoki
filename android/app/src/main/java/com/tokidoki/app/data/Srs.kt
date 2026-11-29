package com.tokidoki.app.data

import com.tokidoki.app.sync.Store
import com.tokidoki.app.sync.SyncMerge
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.doubleOrNull
import java.time.LocalDate
import java.time.LocalDateTime
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * The website's spaced repetition (gradeCard in app.js), on the same data:
 * `tokidoki_srs` holds each card's ease, interval in days, repetitions and
 * next review, under the website's card ids, so an account's progress is
 * shared. Every grade is also counted as the website counts it
 * (`tokidoki_stats`, and the review log of progress-stats.js).
 */
class Srs(private val store: Store) {
    data class State(val easeFactor: Double = 2.5, val interval: Int = 0, val repetitions: Int = 0, val nextReview: Long = 0)

    private var cards: MutableMap<String, JsonElement> = load()
    private var loadedAt = store.version
    private var lastReview = 0L

    private fun obj(key: String): Map<String, JsonElement> = SyncMerge.parse(store.get(key)) as? JsonObject ?: emptyMap()
    private fun load(): MutableMap<String, JsonElement> = LinkedHashMap(obj(SRS))

    /** The cards, read again if a sync changed them. */
    private fun all(): MutableMap<String, JsonElement> {
        if (store.version != loadedAt) { cards = load(); loadedAt = store.version }
        return cards
    }

    private fun n(v: JsonElement?): Double = (v as? JsonPrimitive)?.doubleOrNull ?: 0.0

    @Synchronized fun state(id: String): State? = (all()[id] as? JsonObject)?.let {
        State(n(it["easeFactor"]).takeIf { e -> e > 0 } ?: 2.5, n(it["interval"]).toInt(), n(it["repetitions"]).toInt(), n(it["nextReview"]).toLong())
    }

    fun isDue(id: String, now: Long = System.currentTimeMillis()): Boolean = state(id)?.let { it.nextReview <= now } ?: false
    fun isNew(id: String): Boolean = state(id) == null
    fun isLearned(id: String): Boolean = (state(id)?.interval ?: 0) >= 1

    @Synchronized fun grade(id: String, good: Boolean, now: Long = System.currentTimeMillis()) {
        val prev = state(id) ?: State()
        val next = if (!good) prev.copy(repetitions = 0, interval = 0, nextReview = now) else {
            val interval = when (prev.repetitions) {
                0 -> 1
                1 -> 3
                else -> Math.floor(prev.interval * prev.easeFactor + 0.5).toInt()
            }
            // "Good" is the website's grade 3, which lowers the ease a little each time.
            val ease = max(1.3, Math.floor((prev.easeFactor - 0.14) * 100 + 0.5) / 100)
            State(ease, interval, prev.repetitions + 1, now + interval * DAY)
        }
        all()[id] = JsonObject(linkedMapOf(
            "easeFactor" to SyncMerge.jsNum(next.easeFactor), "interval" to JsonPrimitive(next.interval),
            "repetitions" to JsonPrimitive(next.repetitions), "nextReview" to JsonPrimitive(next.nextReview),
        ))
        store.set(SRS, JsonObject(cards).toString())
        loadedAt = store.version
        count(good, now)
        log(id, prev, good, now)
        loadedAt = store.version
    }

    private fun num(o: Map<String, JsonElement>, k: String) = n(o[k]).toLong()

    /** tokidoki_stats, as app.js keeps it: totals, today's count and the streak of days. */
    private fun count(good: Boolean, now: Long) {
        val s = LinkedHashMap(obj(STATS))
        val today = day(now)
        val last = (s["lastStudyDate"] as? JsonPrimitive)?.takeIf { it.isString }?.content
        if (last != today) {
            s["streak"] = JsonPrimitive(if (last == LocalDate.parse(today).minusDays(1).toString()) num(s, "streak") + 1 else 1)
            s["lastStudyDate"] = JsonPrimitive(today)
            s["todayReviews"] = JsonPrimitive(0)
            s["todayCorrect"] = JsonPrimitive(0)
        }
        fun bump(k: String) { s[k] = JsonPrimitive(num(s, k) + 1) }
        bump("totalReviews"); bump("todayReviews")
        if (good) { bump("totalCorrect"); bump("todayCorrect") }
        store.set(STATS, JsonObject(s).toString())
    }

    /** The review log (progress-stats.js `record`): per day and kind, per hour, per card age. */
    private fun log(id: String, prev: State, good: Boolean, now: Long) {
        val fail = if (good) 0L else 1L
        val secs = max(1L, min(60L, ((now - lastReview) / 1000.0).roundToInt().toLong()))
        lastReview = now
        fun arr(v: JsonElement?, size: Int) = (v as? JsonArray)?.map { n(it).toLong() }?.takeIf { it.size >= size } ?: List(size) { 0L }
        fun json(l: List<Long>) = JsonArray(l.map { JsonPrimitive(it) })

        val log = LinkedHashMap(obj(DAYLOG))
        val d = LinkedHashMap(log[day(now)] as? JsonObject ?: emptyMap())
        val k = arr(d[kindOf(id)], 3)
        d[kindOf(id)] = json(listOf(k[0] + 1, k[1] + fail, k[2] + secs))
        log[day(now)] = JsonObject(d)
        store.set(DAYLOG, JsonObject(log).toString())

        val totals = LinkedHashMap(obj(TOTALS))
        val hours = (totals["hours"] as? JsonArray).orEmpty().toMutableList()
        while (hours.size < 24) hours.add(json(listOf(0, 0)))
        val hour = LocalDateTime.now().hour
        arr(hours[hour], 2).let { hours[hour] = json(listOf(it[0] + 1, it[1] + fail)) }
        totals["hours"] = JsonArray(hours)
        val ages = LinkedHashMap(totals["cards"] as? JsonObject ?: emptyMap())
        val age = if (prev.interval <= 0) "learning" else if (prev.interval < 21) "young" else "mature"
        arr(ages[age], 2).let { ages[age] = json(listOf(it[0] + 1, it[1] + fail)) }
        totals["cards"] = JsonObject(ages)
        store.set(TOTALS, JsonObject(totals).toString())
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

    val reviewsToday: Int get() = obj(STATS).let { if ((it["lastStudyDate"] as? JsonPrimitive)?.content == day(System.currentTimeMillis())) num(it, "todayReviews").toInt() else 0 }
    val totalGood: Int get() = num(obj(STATS), "totalCorrect").toInt()
    val totalAgain: Int get() = obj(STATS).let { (num(it, "totalReviews") - num(it, "totalCorrect")).toInt() }
    val streak: Int get() = num(obj(STATS), "streak").toInt()

    /** Forgets every card and count (logged in, the next sync forgets them in the account too). */
    fun reset() { for (k in listOf(SRS, STATS, DAYLOG, TOTALS)) store.set(k, null) }

    companion object {
        private const val DAY = 86_400_000L
        const val SRS = "tokidoki_srs"
        const val STATS = "tokidoki_stats"
        const val DAYLOG = "tokidoki_daylog"
        const val TOTALS = "tokidoki_review_totals"

        fun day(t: Long): String = java.time.Instant.ofEpochMilli(t).atZone(java.time.ZoneId.systemDefault()).toLocalDate().toString()

        /** Which practice a card belongs to, by its id (KINDS in progress-stats.js). */
        fun kindOf(id: String): String = when {
            Regex("^\\d+_").containsMatchIn(id) -> "verbs"
            id.startsWith("adj:") || id.startsWith("adjsent:") -> "adjectives"
            id.startsWith("tr_") -> "translate"
            id.startsWith("particle_") || id.startsWith("vparticle_") -> "particles"
            id.startsWith("kana_") -> "kana"
            id.startsWith("kanjiquiz_") || id.startsWith("confusable_") -> "kanji"
            else -> "other"
        }
    }
}
