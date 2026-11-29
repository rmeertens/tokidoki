package com.tokidoki.app.sync

import com.tokidoki.app.data.Srs
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import java.io.File
import java.net.URL

/**
 * Login and sync end to end against the Firebase emulators (auth 9099,
 * Firestore 8080, with the repo's firestore.rules) — two phones and the
 * website (scripts/e2e_site.mjs, which uses the site's sync-merge.js) on one
 * account. Skipped unless TOKIDOKI_EMULATOR=1; see android/README.md.
 */
class SyncEmulatorTest {
    private val project = "tokidoki---japanese-learning"
    private val ep = Endpoints(
        apiKey = "x",
        auth = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1",
        token = "http://127.0.0.1:9099/securetoken.googleapis.com/v1",
        firestore = "http://127.0.0.1:8080/v1",
    )

    private class Phone(ep: Endpoints) {
        val store = Store(null)
        val srs = Srs(store)
        val account = Account(store, ep)
    }

    private fun login(p: Phone, email: String) {
        p.account.sendLink(email)
        assertEquals(email, p.account.pendingEmail)
        val codes = (Json.parseToJsonElement(URL("http://127.0.0.1:9099/emulator/v1/projects/$project/oobCodes").readText()) as JsonObject)["oobCodes"] as JsonArray
        val link = ((codes.last { ((it as JsonObject)["email"] as JsonPrimitive).content == email } as JsonObject)["oobLink"] as JsonPrimitive).content
        // What the emailed link becomes once app-login.html hands it to the app.
        val code = p.account.codeIn(link)
        assertNotNull(code)
        assertEquals(code, p.account.codeIn("tokidoki://login?oobCode=$code&mode=signIn"))
        p.account.finishLogin(code!!)
        assertTrue(p.account.loggedIn)
    }

    private fun site(email: String, card: String? = null): JsonObject {
        val script = generateSequence(File("").absoluteFile) { it.parentFile }.map { File(it, "scripts/e2e_site.mjs") }.first { it.exists() }
        val proc = ProcessBuilder(listOfNotNull("node", script.path, email, card)).redirectErrorStream(true).start()
        val out = proc.inputStream.bufferedReader().readText()
        assertEquals(out, 0, proc.waitFor())
        return Json.parseToJsonElement(out) as JsonObject
    }

    @Test fun twoPhonesAndTheWebsiteShareAnAccount() {
        assumeTrue(System.getenv("TOKIDOKI_EMULATOR") == "1")
        val email = "learner${System.nanoTime()}@example.com"
        val a = Phone(ep); val b = Phone(ep)

        // Studied before logging in: the progress goes to the new account.
        a.srs.grade("3_いく_masu", true)
        a.srs.grade("kana_hiragana_あ", false)
        login(a, email)
        assertTrue(a.account.pending())
        a.account.sync()
        assertFalse(a.account.pending())

        // The website reads it as its own format.
        val seen = site(email)
        assertEquals("2", ((seen["data"] as JsonObject)["integerValue"] as JsonPrimitive).content)
        val srs = Json.parseToJsonElement(((seen["snapshot"] as JsonObject)["tokidoki_srs"] as JsonPrimitive).content) as JsonObject
        assertEquals(setOf("3_いく_masu", "kana_hiragana_あ"), srs.keys)
        assertEquals("1", ((srs["3_いく_masu"] as JsonObject)["interval"] as JsonPrimitive).content)

        // A second phone with its own progress logs in: both are kept. Like the website, a first
        // sync takes the larger of the two totals rather than adding them (they may be the same reviews).
        b.srs.grade("particle_wa1", true)
        login(b, email)
        b.account.sync()
        assertTrue(b.srs.isLearned("3_いく_masu"))
        assertTrue(b.srs.isLearned("particle_wa1"))
        assertEquals(1, b.srs.totalGood)

        // A review on the website reaches the phones, with a key the app doesn't use.
        site(email, "tr_1_0_ja-to-en")
        a.srs.grade("3_いく_te", true)
        a.account.sync()
        for (id in listOf("tr_1_0_ja-to-en", "particle_wa1", "3_いく_te", "3_いく_masu")) assertTrue(id, a.srs.isLearned(id))
        assertEquals("dark", a.store.get("tokidoki-theme"))
        assertEquals(2, a.srs.totalGood)

        // Both phones study the same card while apart: the later review wins, both are counted.
        b.srs.grade("3_いく_masu", false, System.currentTimeMillis() + 60_000)
        a.srs.grade("3_いく_masu", true)
        b.account.sync(); a.account.sync(); b.account.sync()
        assertFalse(a.srs.isLearned("3_いく_masu"))
        assertEquals(a.srs.state("3_いく_masu"), b.srs.state("3_いく_masu"))
        assertEquals(3, a.srs.totalGood); assertEquals(3, b.srs.totalGood)
        assertEquals(2, a.srs.totalAgain)
        assertTrue(SyncMerge.sameSnapshot(SyncMerge.canonical(a.store.snapshot()), SyncMerge.canonical(b.store.snapshot())))
        assertTrue(SyncMerge.sameSnapshot(SyncMerge.canonical(a.store.snapshot()), (site(email)["snapshot"] as JsonObject).mapValues { (it.value as JsonPrimitive).content }))

        // Nothing new: a sync writes nothing (the revision stays).
        val rev = a.store.get(Account.REV)
        a.account.sync(); b.account.sync()
        assertEquals(rev, a.store.get(Account.REV))

        // Logging out keeps the progress on the phone; someone else's account is closed to us.
        b.account.logOut()
        assertFalse(b.account.loggedIn)
        assertTrue(b.srs.isLearned("particle_wa1"))
        val other = Phone(ep)
        login(other, "other${System.nanoTime()}@example.com")
        other.account.sync()
        assertTrue(other.srs.isNew("3_いく_masu"))
    }
}
