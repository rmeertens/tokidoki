package com.tokidoki.app.sync

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import kotlinx.serialization.json.putJsonObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/** Where the login and the database are; the tests point these at the Firebase emulators. */
class Endpoints(
    val apiKey: String = "AIzaSyCbBS7IM7i76JaUBNSpHS3nX4kbK9o1Df8",  // public by design, as in sync.js
    val projectId: String = "tokidoki---japanese-learning",
    val auth: String = "https://identitytoolkit.googleapis.com/v1",
    val token: String = "https://securetoken.googleapis.com/v1",
    val firestore: String = "https://firestore.googleapis.com/v1",
    /** The page the emailed link opens, which hands the login code to the app. */
    val continueUrl: String = "https://tokidoki.meertens.dev/app-login.html",
)

class ApiException(val status: String, message: String) : Exception(message)

/**
 * The optional login and sync, as the website's sync.js does it: log in by
 * emailed link (no password), then keep the `tokidoki_` keys in one Firestore
 * document, users/{uid}, through Firestore's REST API with the login's ID
 * token. A sync reads the account's revision first, downloads the rest only
 * if another device wrote since, merges (SyncMerge) and writes just the
 * fields that changed, on condition nobody else wrote meanwhile.
 *
 * Its own bookkeeping lives in the store's `tokidoki_sync…` keys, which are
 * never synced. All calls block: run them off the main thread.
 */
class Account(private val store: Store, private val ep: Endpoints = Endpoints()) {
    val email: String? get() = store.get(EMAIL)
    val loggedIn: Boolean get() = store.get(UID) != null
    /** The address a login link was sent to, until the link is used. */
    val pendingEmail: String? get() = store.get(PENDING)
    val lastSync: Long get() = store.get(TIME)?.toLongOrNull() ?: 0

    private var idToken: String? = null
    private var idTokenUntil = 0L

    // ─── HTTP ────────────────────────────────────────────────────────────────

    private fun http(method: String, url: String, body: JsonElement? = null, bearer: String? = null): Pair<Int, JsonObject> {
        val c = URL(url).openConnection() as HttpURLConnection
        c.requestMethod = method
        c.connectTimeout = 15000
        c.readTimeout = 30000
        bearer?.let { c.setRequestProperty("Authorization", "Bearer $it") }
        if (body != null) {
            c.doOutput = true
            c.setRequestProperty("Content-Type", "application/json")
            c.outputStream.use { it.write(body.toString().toByteArray()) }
        }
        val code = c.responseCode
        val text = (if (code < 400) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText() }.orEmpty()
        val json = runCatching { Json.parseToJsonElement(text) as JsonObject }.getOrDefault(JsonObject(emptyMap()))
        return code to json
    }

    private fun call(method: String, url: String, body: JsonElement? = null, bearer: String? = null): JsonObject? {
        val (code, json) = http(method, url, body, bearer)
        if (code == 404 && method == "GET") return null
        if (code >= 400) {
            val err = json["error"] as? JsonObject
            val message = (err?.get("message") as? JsonPrimitive)?.content ?: "HTTP $code"
            throw ApiException((err?.get("status") as? JsonPrimitive)?.content ?: message.substringBefore(' '), message)
        }
        return json
    }

    private fun JsonObject.str(k: String) = (this[k] as? JsonPrimitive)?.content

    // ─── Login ───────────────────────────────────────────────────────────────

    /** Emails a login link to [email]. */
    fun sendLink(email: String) {
        call("POST", "${ep.auth}/accounts:sendOobCode?key=${ep.apiKey}", buildJsonObject {
            put("requestType", "EMAIL_SIGNIN"); put("email", email); put("continueUrl", ep.continueUrl); put("canHandleCodeInApp", true)
        })
        store.set(PENDING, email)
    }

    /** The login code in an emailed link, the page it opens, or tokidoki://login?oobCode=…; a bare code is taken as it is. */
    fun codeIn(link: String): String? {
        val text = link.trim()
        Regex("[?&]oobCode=([^&#\\s]+)").find(java.net.URLDecoder.decode(text, "UTF-8"))?.let { return it.groupValues[1] }
        return text.takeIf { it.isNotEmpty() && !it.contains(Regex("[\\s/:?]")) }
    }

    /** Finishes the login with the code from the emailed link. */
    fun finishLogin(code: String, email: String? = pendingEmail) {
        email ?: throw ApiException("NO_EMAIL", "Enter the email address the link was sent to.")
        val r = call("POST", "${ep.auth}/accounts:signInWithEmailLink?key=${ep.apiKey}", buildJsonObject { put("email", email); put("oobCode", code) })!!
        val uid = r.str("localId")!!
        if (store.get(UID) != uid) forget()   // another account: nothing agreed with it yet
        store.set(REFRESH, r.str("refreshToken"))
        store.set(EMAIL, r.str("email") ?: email)
        store.set(UID, uid)
        store.set(PENDING, null)
        idToken = r.str("idToken")
        idTokenUntil = System.currentTimeMillis() + ((r.str("expiresIn")?.toLongOrNull() ?: 3600) - 300) * 1000
    }

    /** Logs out. Progress stays on the phone; the user's Claude key belongs to the account, so it goes. */
    fun logOut() {
        forget()
        for (k in listOf(UID, EMAIL, REFRESH, PENDING)) store.set(k, null)
        store.set("tokidoki_claude_key", null)
        idToken = null
    }

    private fun forget() { for (k in listOf(BASE, REV, TIME)) store.set(k, null) }

    private fun token(): String {
        idToken?.takeIf { System.currentTimeMillis() < idTokenUntil }?.let { return it }
        val refresh = store.get(REFRESH) ?: throw ApiException("UNAUTHENTICATED", "Not logged in")
        val c = URL("${ep.token}/token?key=${ep.apiKey}").openConnection() as HttpURLConnection
        c.requestMethod = "POST"; c.doOutput = true
        c.setRequestProperty("Content-Type", "application/x-www-form-urlencoded")
        c.outputStream.use { it.write("grant_type=refresh_token&refresh_token=${URLEncoder.encode(refresh, "UTF-8")}".toByteArray()) }
        val code = c.responseCode
        val text = (if (code < 400) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText() }.orEmpty()
        val r = runCatching { Json.parseToJsonElement(text) as JsonObject }.getOrDefault(JsonObject(emptyMap()))
        // The login was revoked or the account deleted: log out, keeping the progress here.
        if (code == 400 || code == 401 || code == 403) { logOut(); throw ApiException("UNAUTHENTICATED", "Please log in again.") }
        val t = r.str("id_token") ?: throw ApiException("UNAVAILABLE", "HTTP $code")
        idToken = t
        idTokenUntil = System.currentTimeMillis() + ((r.str("expires_in")?.toLongOrNull() ?: 3600) - 300) * 1000
        return t
    }

    // ─── Firestore's typed values ↔ plain ones (strings, integers, maps) ─────

    private fun fromValue(v: JsonElement?): Any? {
        val o = v as? JsonObject ?: return null
        o.str("stringValue")?.let { if ("stringValue" in o) return it }
        if ("integerValue" in o) return o.str("integerValue")?.toLongOrNull()
        if ("doubleValue" in o) return o.str("doubleValue")?.toDoubleOrNull()?.toLong()
        if ("mapValue" in o) return fromFields((o["mapValue"] as JsonObject)["fields"])
        return null
    }
    private fun fromFields(fields: JsonElement?): Map<String, Any?> = (fields as? JsonObject).orEmpty().mapValues { fromValue(it.value) }
    private fun str(v: String) = buildJsonObject { put("stringValue", v) }
    private fun int(v: Long) = buildJsonObject { put("integerValue", v.toString()) }
    private fun map(m: Map<String, String>) = buildJsonObject { putJsonObject("mapValue") { putJsonObject("fields") { m.forEach { (k, v) -> put(k, str(v)) } } } }

    private val PLAIN = Regex("^[A-Za-z_][A-Za-z_0-9]*$")
    private fun fieldPath(vararg names: String) = names.joinToString(".") { if (PLAIN.matches(it)) it else "`" + it.replace(Regex("[\\\\`]")) { m -> "\\" + m.value } + "`" }

    // ─── Syncing ─────────────────────────────────────────────────────────────

    private fun loadBase(): Map<String, String> = (SyncMerge.parse(store.get(BASE)) as? JsonObject).orEmpty()
        .mapValues { (it.value as JsonPrimitive).content }

    /** Merges this phone's progress with the account's. Retries when another device wrote meanwhile. */
    @Synchronized fun sync() {
        if (!loggedIn) return
        var tries = 1
        while (true) {
            try { return run() } catch (e: ApiException) { if (e.status !in CONFLICTS || tries++ >= 3) throw e }
        }
    }

    /** Whether something here hasn't been sent to the account yet. */
    fun pending(): Boolean = loggedIn && (store.get(REV) == null || !SyncMerge.sameSnapshot(SyncMerge.canonical(store.snapshot()), loadBase()))

    private fun run() {
        val uid = store.get(UID) ?: return
        val bearer = token()
        val docs = "${ep.firestore}/projects/${ep.projectId}/databases/(default)/documents"
        val doc = "$docs/users/${URLEncoder.encode(uid, "UTF-8")}"
        val atVersion = store.version
        val local = SyncMerge.canonical(store.snapshot())
        var base = SyncMerge.canonical(loadBase())

        val meta = call("GET", "$doc?mask.fieldPaths=data&mask.fieldPaths=rev", bearer = bearer)
        if (meta == null) base = emptyMap()
        val m = fromFields(meta?.get("fields"))
        var updateTime = meta?.str("updateTime")
        var rev = (m["rev"] as? Long) ?: 0
        var remote: Map<String, String> = emptyMap()
        var remoteEnc = SyncMerge.encodeAccount(emptyMap())
        var legacy = false
        if (meta != null && m["data"] == SyncMerge.FORMAT.toLong() && rev > 0 && rev.toString() == store.get(REV)) {
            remote = base
            remoteEnc = SyncMerge.encodeAccount(base)
        } else if (meta != null) {
            val full = call("GET", doc, bearer = bearer) ?: throw ApiException("NOT_FOUND", "Account document went away")
            val f = fromFields(full["fields"])
            updateTime = full.str("updateTime")
            rev = (f["rev"] as? Long) ?: 0
            @Suppress("UNCHECKED_CAST")
            fun strings(v: Any?) = (v as? Map<String, Any?>).orEmpty().filterValues { it is String } as Map<String, String>
            if (f["data"] == SyncMerge.FORMAT.toLong()) {
                remoteEnc = SyncMerge.Account(SyncMerge.FIELDS.associateWith { strings(f[it]) })
                remote = SyncMerge.decodeAccount(remoteEnc)
            } else if (f["data"] is Long) {
                // A format newer than this app knows: leave the account alone.
                throw ApiException("UPDATE_APP", "Your account was saved by a newer version of Tokidoki. Update the app to sync.")
            } else {
                // The first format, { data: { key: raw } }: rewritten in full below.
                legacy = true
                if (f["data"] is Map<*, *>) remote = SyncMerge.canonical(strings(f["data"])) else base = emptyMap()
            }
        }
        if (store.get(UID) != uid) return
        val merged = SyncMerge.mergeAll(base, local, remote)
        val mergedEnc = SyncMerge.encodeAccount(merged)

        val changes = if (legacy) null else SyncMerge.diffAccount(remoteEnc, mergedEnc)
        val empty = meta == null && merged.isEmpty()
        if (!empty && (legacy || meta == null || changes!!.isNotEmpty())) {
            rev += 1
            val paths = mutableListOf("data", "rev")
            val fields = LinkedHashMap<String, JsonElement>()
            fields["data"] = int(SyncMerge.FORMAT.toLong())
            fields["rev"] = int(rev)
            if (changes != null) {
                val byField = LinkedHashMap<String, MutableMap<String, String>>()
                for ((f, n, v) in changes) {
                    paths += fieldPath(f, n)
                    if (v != null) byField.getOrPut(f) { LinkedHashMap() }[n] = v
                }
                byField.forEach { (f, values) -> fields[f] = map(values) }
            } else {
                SyncMerge.FIELDS.forEach { fields[it] = map(mergedEnc[it]) }
                paths += SyncMerge.FIELDS + "updatedAt"
            }
            call("POST", "$docs:commit", buildJsonObject {
                putJsonArray("writes") {
                    add(buildJsonObject {
                        putJsonObject("update") { put("name", "projects/${ep.projectId}/databases/(default)/documents/users/$uid"); put("fields", JsonObject(fields)) }
                        putJsonObject("updateMask") { put("fieldPaths", JsonArray(paths.map { JsonPrimitive(it) })) }
                        putJsonObject("currentDocument") { if (meta != null) put("updateTime", updateTime) else put("exists", false) }
                    })
                }
            }, bearer)
        }

        // Take the merge onto the phone, unless something was saved while this
        // ran: then the base stays what the phone had, and the next sync sorts it out.
        val localChanged = !SyncMerge.sameSnapshot(local, merged)
        val agreed = !localChanged || store.replace(merged, atVersion)
        store.set(BASE, JsonObject((if (agreed) merged else local).mapValues { JsonPrimitive(it.value) }).toString())
        store.set(REV, if (agreed && rev > 0) rev.toString() else null)
        store.set(TIME, System.currentTimeMillis().toString())
    }

    companion object {
        const val UID = "tokidoki_sync_uid"
        const val BASE = "tokidoki_sync_base"
        const val TIME = "tokidoki_sync_time"
        const val REV = "tokidoki_sync_rev"
        const val EMAIL = "tokidoki_sync_account_email"
        const val PENDING = "tokidoki_sync_email"
        const val REFRESH = "tokidoki_sync_refresh"
        private val CONFLICTS = setOf("FAILED_PRECONDITION", "ABORTED", "ALREADY_EXISTS", "NOT_FOUND")
    }
}
