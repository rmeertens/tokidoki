package com.tokidoki.app.sync

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** The Kotlin merge against what the website's sync-merge.js does (scripts/sync_fixtures.mjs). */
class SyncMergeTest {
    private fun strings(o: Any?) = (o as JsonObject).mapValues { (it.value as JsonPrimitive).content }
    private val cases = Json.parseToJsonElement(javaClass.getResource("/sync-fixtures.json")!!.readText()) as JsonArray

    @Test fun mergesLikeTheWebsite() {
        for ((i, c) in cases.withIndex()) {
            c as JsonObject
            val merged = SyncMerge.mergeAll(strings(c["base"]), strings(c["local"]), strings(c["remote"]))
            val want = strings(c["merged"])
            assertEquals("case $i keys", want.keys, merged.keys)
            for (k in want.keys) assertTrue("case $i $k\n want ${want[k]}\n got  ${merged[k]}", SyncMerge.same(SyncMerge.parse(want[k]), SyncMerge.parse(merged[k])))
        }
    }

    @Test fun laysOutTheAccountLikeTheWebsite() {
        for ((i, c) in cases.withIndex()) {
            c as JsonObject
            val merged = strings(c["merged"])
            val enc = SyncMerge.encodeAccount(merged)
            val want = c["enc"] as JsonObject
            for (f in SyncMerge.FIELDS) assertEquals("case $i field $f", strings(want[f]), enc[f])
            val back = SyncMerge.decodeAccount(enc)
            val decoded = strings(c["decoded"])
            assertEquals("case $i decoded keys", decoded.keys, back.keys)
            for (k in decoded.keys) assertTrue("case $i decoded $k", SyncMerge.same(SyncMerge.parse(decoded[k]), SyncMerge.parse(back[k])))
            assertTrue("case $i canonical", SyncMerge.sameSnapshot(SyncMerge.canonical(merged), merged))
            val diff = SyncMerge.diffAccount(SyncMerge.encodeAccount(strings(c["remote"])), enc).map { (f, n, v) -> listOf(f, n, v) }.toSet()
            val wantDiff = (c["diff"] as JsonArray).map { d -> (d as JsonArray).map { if (it is JsonNull) null else (it as JsonPrimitive).content } }.toSet()
            assertEquals("case $i diff", wantDiff, diff)
        }
    }
}
