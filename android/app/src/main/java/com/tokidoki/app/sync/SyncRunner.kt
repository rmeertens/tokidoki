package com.tokidoki.app.sync

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/**
 * Runs the account's network calls off the main thread and holds what the
 * Account screen shows. Like the website, saves are batched: a sync goes out
 * once saving has paused for 30 seconds (two minutes at most during non-stop
 * study), when the app is left, and when it's opened after a couple of minutes.
 */
class SyncRunner(private val store: Store, val account: Account) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var timer: Job? = null
    private var pendingSince = 0L

    var loggedIn by mutableStateOf(account.loggedIn); private set
    var email by mutableStateOf(account.email); private set
    var sentTo by mutableStateOf(account.pendingEmail); private set
    var busy by mutableStateOf(false); private set
    var syncing by mutableStateOf(false); private set
    var message by mutableStateOf<String?>(null); private set
    var error by mutableStateOf(false); private set
    var lastSync by mutableStateOf(account.lastSync); private set
    /** Goes up whenever a sync brought progress from the account, so screens read it again. */
    var changes by mutableIntStateOf(0); private set
    /** A login code waiting for its email address. */
    var heldCode by mutableStateOf<String?>(null); private set
    /** Goes up when a login link opens the app. */
    var linkOpened by mutableIntStateOf(0); private set

    init {
        store.onChange { key ->
            if (key.isEmpty()) scope.launch { changes++ }
            else if (SyncMerge.isTracked(key) && account.loggedIn) scope.launch { schedule() }
        }
    }

    private fun schedule() {
        val now = System.currentTimeMillis()
        if (pendingSince == 0L) pendingSince = now
        timer?.cancel()
        val wait = (pendingSince + MAX_WAIT - now).coerceIn(0, PUSH_DELAY)
        timer = scope.launch { delay(wait); syncNow() }
    }

    private fun refresh() {
        loggedIn = account.loggedIn; email = account.email; sentTo = account.pendingEmail; lastSync = account.lastSync
    }

    private fun say(text: String?, isError: Boolean = false) { message = text; error = isError }

    private fun text(e: Exception): String = when ((e as? ApiException)?.status) {
        "INVALID_EMAIL", "MISSING_EMAIL" -> "That doesn't look like an email address."
        "INVALID_OOB_CODE", "EXPIRED_OOB_CODE" -> "That login link has expired or was already used. Send yourself a new one."
        "NO_EMAIL" -> "Enter the email address the link was sent to."
        "TOO_MANY_ATTEMPTS_TRY_LATER", "QUOTA_EXCEEDED" -> "Too many tries. Please wait a little and try again."
        "UPDATE_APP", "UNAUTHENTICATED" -> e.message ?: "Please log in again."
        null -> "Couldn't reach the login service. Check your connection."
        else -> "Something went wrong. Please try again."
    }

    fun sendLink(address: String) {
        if (busy) return
        busy = true; say(null)
        scope.launch {
            try { withContext(Dispatchers.IO) { account.sendLink(address.trim()) } } catch (e: Exception) { say(text(e), true) }
            busy = false; refresh()
        }
    }

    /** Use another address: forget the link that was sent. */
    fun cancelLink() { store.set(Account.PENDING, null); heldCode = null; say(null); refresh() }

    /** [link]: the emailed link, the tokidoki://login link it leads to, or the code itself. */
    fun finishLogin(link: String, address: String? = null) {
        linkOpened++
        val code = account.codeIn(link)
        if (code == null) { say("That isn't a login link.", true); return }
        val to = address?.trim()?.takeIf { it.isNotEmpty() } ?: account.pendingEmail
        if (to == null) {
            // The link was asked for elsewhere (or the app's data was cleared): ask which address it was sent to.
            heldCode = code
            say("Enter the email address the link was sent to.")
            return
        }
        if (busy) return
        busy = true; say(null)
        scope.launch {
            try {
                withContext(Dispatchers.IO) { account.finishLogin(code, to) }
                heldCode = null
                say("You're logged in. Your progress is now saved to your account.")
                refresh()
                syncNow()
            } catch (e: Exception) { say(text(e), true) }
            busy = false; refresh()
        }
    }

    fun logOut() {
        timer?.cancel()
        account.logOut()
        say(null); refresh()
    }

    /** When the app comes to the front: check the account if it's been a couple of minutes, or something is unsent. */
    fun syncIfDue() {
        if (!account.loggedIn) return
        scope.launch {
            val due = System.currentTimeMillis() - account.lastSync > PULL_EVERY || withContext(Dispatchers.IO) { account.pending() }
            if (due) syncNow()
        }
    }

    fun syncNow(onlyIfPending: Boolean = false) {
        if (!account.loggedIn || (onlyIfPending && timer?.isActive != true)) return
        timer?.cancel()
        pendingSince = 0
        syncing = true
        scope.launch {
            try {
                withContext(Dispatchers.IO) { account.sync() }
                if (error) say(null)
            } catch (e: Exception) {
                say(if ((e as? ApiException)?.status in setOf("UPDATE_APP", "UNAUTHENTICATED")) e.message else
                    "Couldn't sync just now — your progress is still saved on this phone.", true)
            }
            syncing = false; refresh()
        }
    }

    private companion object {
        const val PUSH_DELAY = 30_000L
        const val MAX_WAIT = 120_000L
        const val PULL_EVERY = 120_000L
    }
}
