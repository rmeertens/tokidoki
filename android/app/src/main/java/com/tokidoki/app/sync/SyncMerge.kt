package com.tokidoki.app.sync

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.longOrNull
import kotlin.math.max
import kotlin.math.roundToLong

/**
 * The website's sync-merge.js in Kotlin: how this phone's progress and the
 * account's are merged, and how the account document is laid out. Keep the
 * two in step — `SyncMergeTest` compares this with the JavaScript's results.
 *
 * Only the rules for the keys the app writes are here (the SRS store, the
 * stats, the review log); a key the app never changes always equals the
 * base, so the account's value is taken as it is.
 */
object SyncMerge {
    private val PREFIX = Regex("^tokidoki[_-]")
    fun isTracked(key: String) = PREFIX.containsMatchIn(key) && !key.startsWith("tokidoki_sync")

    private const val DAY = 86_400_000.0
    private const val MIN = 60_000.0

    fun parse(raw: String?): JsonElement? {
        raw ?: return null
        return try { Json.parseToJsonElement(raw) } catch (e: Exception) { JsonPrimitive(raw) }
    }

    private fun num(v: JsonElement?): Double = when (v) {
        is JsonPrimitive -> if (v.isString) v.content.toDoubleOrNull() ?: 0.0 else v.doubleOrNull ?: if (v.booleanOrNull == true) 1.0 else 0.0
        else -> 0.0
    }.let { if (it.isNaN()) 0.0 else it }

    /** A number as JavaScript's JSON.stringify writes it: whole numbers without ".0". */
    fun jsNum(d: Double): JsonPrimitive = if (d == Math.rint(d) && Math.abs(d) < 9e15) JsonPrimitive(d.toLong()) else JsonPrimitive(d)

    /** Order-insensitive equality for parsed JSON (1 and 1.0 are the same number). */
    fun same(a: JsonElement?, b: JsonElement?): Boolean {
        if (a == null || b == null) return a == null && b == null
        if (a is JsonArray || b is JsonArray) {
            return a is JsonArray && b is JsonArray && a.size == b.size && a.indices.all { same(a[it], b[it]) }
        }
        if (a is JsonObject || b is JsonObject) {
            return a is JsonObject && b is JsonObject && a.size == b.size && a.all { (k, v) -> k in b && same(v, b[k]) }
        }
        if (a is JsonNull || b is JsonNull) return a is JsonNull && b is JsonNull
        a as JsonPrimitive; b as JsonPrimitive
        if (a.isString != b.isString) return false
        if (a.isString) return a.content == b.content
        val x = a.doubleOrNull; val y = b.doubleOrNull
        return if (x != null && y != null) x == y else a.content == b.content
    }

    private fun obj(v: JsonElement?): JsonObject = v as? JsonObject ?: JsonObject(emptyMap())

    /** Three-way merge of { id: entry } maps: an entry one side removed (and the other left as it was) goes. */
    fun mergeMap(base: JsonElement?, local: JsonElement?, remote: JsonElement?, pick: (JsonElement, JsonElement, JsonElement?) -> JsonElement): JsonObject {
        val b = obj(base); val l = obj(local); val r = obj(remote)
        val out = LinkedHashMap<String, JsonElement>()
        for (k in l.keys + r.keys) {
            val lv = l[k]; val rv = r[k]; val bv = b[k]
            when {
                lv == null -> if (k !in b || !same(rv, bv)) out[k] = rv!!
                rv == null -> if (k !in b || !same(lv, bv)) out[k] = lv
                else -> out[k] = if (same(lv, rv)) lv else pick(lv, rv, bv)
            }
        }
        return JsonObject(out)
    }

    private fun reviewedAt(c: JsonElement): Double = num(obj(c)["nextReview"]) - num(obj(c)["interval"]) * DAY
    private fun laterReview(l: JsonElement, r: JsonElement): JsonElement {
        val tl = reviewedAt(l); val tr = reviewedAt(r)
        if (tl != tr) return if (tl > tr) l else r
        return if (num(obj(r)["repetitions"]) > num(obj(l)["repetitions"])) r else l
    }

    /** Counters each side only adds to: the reviews done on each side since the base, added together. */
    fun addCounts(l: JsonElement?, r: JsonElement?, b: JsonElement?, first: Boolean): JsonElement {
        if (l is JsonArray || r is JsonArray) {
            val la = l as? JsonArray ?: JsonArray(emptyList()); val ra = r as? JsonArray ?: JsonArray(emptyList()); val ba = b as? JsonArray ?: JsonArray(emptyList())
            return JsonArray(List(max(la.size, ra.size)) { addCounts(la.getOrNull(it), ra.getOrNull(it), ba.getOrNull(it), first) })
        }
        if (l is JsonObject || r is JsonObject) {
            val lo = obj(l); val ro = obj(r); val bo = obj(b)
            return JsonObject((lo.keys + ro.keys).associateWith { addCounts(lo[it], ro[it], bo[it], first) })
        }
        val x = num(l); val y = num(r)
        return jsNum(if (first) max(x, y) else max(max(x, y), x + y - num(b)))
    }

    private fun mergeStats(base: JsonElement?, l: JsonObject, r: JsonObject): JsonObject {
        val b = obj(base)
        fun add(k: String) = max(max(num(l[k]), num(r[k])), if (k in b) num(l[k]) + num(r[k]) - num(b[k]) else 0.0)
        val out = LinkedHashMap<String, JsonElement>(r)
        out.putAll(l)
        out["totalReviews"] = jsNum(add("totalReviews"))
        out["totalCorrect"] = jsNum(add("totalCorrect"))
        fun date(o: JsonObject) = (o["lastStudyDate"] as? JsonPrimitive)?.takeIf { it.isString }?.content.orEmpty()
        val dl = date(l); val dr = date(r)
        if (dl == dr) {
            val sameDay = (b["lastStudyDate"] as? JsonPrimitive)?.takeIf { it.isString }?.content == dl && (dl.isNotEmpty() || "lastStudyDate" in b)
            for (k in listOf("todayReviews", "todayCorrect")) out[k] = jsNum(if (sameDay) add(k) else max(num(l[k]), num(r[k])))
            out["streak"] = jsNum(max(num(l["streak"]), num(r["streak"])))
        } else {
            val newer = if (dl > dr) l else r
            for (k in listOf("lastStudyDate", "streak", "todayReviews", "todayCorrect")) newer[k]?.let { out[k] = it } ?: out.remove(k)
        }
        return JsonObject(out)
    }

    private val RULES: Map<String, (JsonElement?, JsonObject, JsonObject) -> JsonElement> = mapOf(
        "tokidoki_srs" to { b, l, r -> mergeMap(b, l, r) { x, y, _ -> laterReview(x, y) } },
        "tokidoki_stats" to { b, l, r -> mergeStats(b, l, r) },
        "tokidoki_daylog" to { b, l, r -> mergeMap(b, l, r) { le, re, be -> addCounts(le, re, be, b !is JsonObject) } },
        "tokidoki_review_totals" to { b, l, r -> addCounts(l, r, b, b !is JsonObject) },
    )

    fun mergeKey(key: String, baseRaw: String?, localRaw: String?, remoteRaw: String?, firstSync: Boolean): String? {
        val b = parse(baseRaw); val l = parse(localRaw); val r = parse(remoteRaw)
        if (same(l, r)) return localRaw
        if (same(l, b)) return remoteRaw
        if (same(r, b)) return localRaw
        val rule = RULES[key]
        if (rule != null && l is JsonObject && r is JsonObject) return rule(b, l, r).toString()
        if (localRaw == null) return remoteRaw
        if (remoteRaw == null) return localRaw
        return if (firstSync) remoteRaw else localRaw
    }

    fun mergeAll(base: Map<String, String>, local: Map<String, String>, remote: Map<String, String>): Map<String, String> {
        val firstSync = base.isEmpty()
        val out = LinkedHashMap<String, String>()
        for (key in local.keys + remote.keys) {
            if (!isTracked(key)) continue
            mergeKey(key, base[key], local[key], remote[key], firstSync)?.let { out[key] = it }
        }
        return out
    }

    fun sameSnapshot(a: Map<String, String>, b: Map<String, String>): Boolean =
        a.size == b.size && a.all { (k, v) -> k in b && same(parse(v), parse(b[k])) }

    // ─── The account document (see sync-merge.js: k, s, l) ────────────────────

    const val FORMAT = 2
    val FIELDS = listOf("k", "s", "l")

    /** { k: { key: raw }, s: { bucket: packed cards }, l: { month: JSON } } */
    class Account(val fields: Map<String, Map<String, String>>) {
        operator fun get(f: String): Map<String, String> = fields[f].orEmpty()
    }

    private fun hash(s: String): Int {
        var h = 0x811c9dc5.toInt()
        for (ch in s) { h = h xor ch.code; h *= 0x01000193 }
        return h
    }

    private val CARD_KEYS = setOf("easeFactor", "interval", "repetitions", "nextReview")
    private fun finite(v: JsonElement?) = v is JsonPrimitive && !v.isString && v.doubleOrNull?.isFinite() == true
    private fun count(v: JsonElement?) = finite(v) && num(v).let { it >= 0 && it == Math.rint(it) }

    /** JavaScript's Math.round: halves go up. */
    private fun jsRound(d: Double): Long = Math.floor(d + 0.5).toLong()

    fun encodeCard(c: JsonElement): String {
        if (c is JsonObject && c.keys == CARD_KEYS && finite(c["easeFactor"]) && count(c["interval"]) && count(c["repetitions"]) && finite(c["nextReview"])) {
            return "${jsRound(num(c["easeFactor"]) * 100)},${num(c["interval"]).toLong()},${num(c["repetitions"]).toLong()},${jsRound(num(c["nextReview"]) / MIN)}"
        }
        return c.toString()
    }

    private val COMPACT = Regex("^-?\\d+,\\d+,\\d+,-?\\d+$")
    fun decodeCard(v: String): JsonElement {
        if (!COMPACT.matches(v)) return parse(v)!!
        val (e, i, r, d) = v.split(",").map { it.toDouble() }
        return JsonObject(linkedMapOf("easeFactor" to jsNum(e / 100), "interval" to jsNum(i), "repetitions" to jsNum(r), "nextReview" to jsNum(d * MIN)))
    }

    private fun packCards(entries: List<Pair<String, JsonElement>>): String {
        var prev = ""
        return entries.joinToString("\n") { (id, c) ->
            val v = encodeCard(c)
            val line = if (id.contains('\t') || id.contains('\n')) JsonArray(listOf(JsonPrimitive(id), JsonPrimitive(v))).toString() else {
                var p = 0
                while (p < id.length && p < prev.length && id[p] == prev[p]) p++
                "$p ${id.substring(p)}\t$v"
            }
            prev = id
            line
        }
    }

    private val LINE = Regex("^(\\d+) ([^\\t]*)\\t(.*)$", RegexOption.DOT_MATCHES_ALL)
    private fun unpackCards(str: String): List<Pair<String, JsonElement>> {
        var prev = ""
        return str.split("\n").filter { it.isNotEmpty() }.map { line ->
            val id: String; val v: String
            if (line[0] == '[') {
                val a = Json.parseToJsonElement(line) as JsonArray
                id = (a[0] as JsonPrimitive).content; v = (a[1] as JsonPrimitive).content
            } else {
                val m = LINE.find(line)!!
                id = prev.take(m.groupValues[1].toInt()) + m.groupValues[2]; v = m.groupValues[3]
            }
            prev = id
            id to decodeCard(v)
        }
    }

    /** JavaScript's string order (by UTF-16 unit), which is Kotlin's String order too. */
    fun encodeAccount(snap: Map<String, String>): Account {
        val k = LinkedHashMap<String, String>(); val s = LinkedHashMap<String, String>(); val l = LinkedHashMap<String, String>()
        for ((key, raw) in snap) {
            val o = if (key == "tokidoki_srs" || key == "tokidoki_daylog") parse(raw) as? JsonObject else null
            if (o == null || o.isEmpty()) { k[key] = raw; continue }
            if (key == "tokidoki_srs") {
                o.entries.sortedBy { it.key }.groupBy { "%02x".format(hash(it.key) and 255) }
                    .forEach { (b, es) -> s[b] = packCards(es.map { it.key to it.value }) }
            } else {
                o.entries.sortedBy { it.key }.groupBy { it.key.take(7) }
                    .forEach { (b, es) -> l[b] = JsonObject(es.associate { it.key to it.value }).toString() }
            }
        }
        return Account(mapOf("k" to k, "s" to s, "l" to l))
    }

    fun decodeAccount(enc: Account): Map<String, String> {
        val out = LinkedHashMap(enc["k"])
        if (enc["s"].isNotEmpty()) {
            val o = LinkedHashMap<String, JsonElement>()
            enc["s"].toSortedMap().values.forEach { unpackCards(it).forEach { (id, v) -> o[id] = v } }
            out["tokidoki_srs"] = JsonObject(o).toString()
        }
        if (enc["l"].isNotEmpty()) {
            val o = LinkedHashMap<String, JsonElement>()
            enc["l"].toSortedMap().values.forEach { (parse(it) as? JsonObject)?.let(o::putAll) }
            out["tokidoki_daylog"] = JsonObject(o).toString()
        }
        return out
    }

    /** A snapshot after a trip through the account (ease rounded, due times to the minute). */
    fun canonical(snap: Map<String, String>): Map<String, String> {
        val srs = snap["tokidoki_srs"] ?: return snap
        val back = decodeAccount(encodeAccount(mapOf("tokidoki_srs" to srs)))["tokidoki_srs"] ?: return snap
        return snap + ("tokidoki_srs" to back)
    }

    /** The fields that differ: (field, name, value), value null for a field to delete. */
    fun diffAccount(before: Account, after: Account): List<Triple<String, String, String?>> {
        val out = mutableListOf<Triple<String, String, String?>>()
        for (f in FIELDS) for (n in before[f].keys + after[f].keys) if (before[f][n] != after[f][n]) out += Triple(f, n, after[f][n])
        return out
    }
}
