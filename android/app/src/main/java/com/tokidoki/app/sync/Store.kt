package com.tokidoki.app.sync

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.io.File

/**
 * What the website keeps in localStorage: `tokidoki_…` keys, each a JSON
 * string. The app keeps the same keys in one file, so an account's progress
 * is the same data on the phone and in the browser (see sync-merge.js).
 * Keys the app doesn't use itself are kept as they came from the account.
 */
class Store(private val file: File?) {
    private val data = LinkedHashMap<String, String>()
    private val listeners = mutableListOf<(String) -> Unit>()

    /** Counts every change, so a sync can tell whether something was saved while it ran. */
    @Volatile var version = 0L
        private set

    init {
        if (file != null && file.exists()) runCatching {
            Json.parseToJsonElement(file!!.readText()).jsonObject.forEach { (k, v) -> data[k] = v.jsonPrimitive.content }
        }
    }

    @Synchronized fun get(key: String): String? = data[key]

    fun set(key: String, value: String?) {
        synchronized(this) {
            if (data[key] == value) return
            if (value == null) data.remove(key) else data[key] = value
            version++
            save()
        }
        listeners.toList().forEach { it(key) }
    }

    /** The synced keys: everything but the sync's own bookkeeping. */
    @Synchronized fun snapshot(): Map<String, String> = data.filterKeys { SyncMerge.isTracked(it) }

    /** Replaces the synced keys with [merged]; false (and nothing changes) if something was saved since [atVersion]. */
    fun replace(merged: Map<String, String>, atVersion: Long): Boolean {
        synchronized(this) {
            if (version != atVersion) return false
            data.keys.filter { SyncMerge.isTracked(it) && it !in merged }.forEach { data.remove(it) }
            data.putAll(merged)
            save()
        }
        listeners.toList().forEach { it("") }
        return true
    }

    fun onChange(listener: (String) -> Unit) { listeners += listener }

    private fun save() {
        file ?: return
        val tmp = File(file.path + ".tmp")
        tmp.writeText(JsonObject(data.mapValues { JsonPrimitive(it.value) }).toString())
        tmp.renameTo(file)
    }
}
