package com.tokidoki.app.ui.screens

import android.text.format.DateUtils
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.tokidoki.app.ui.components.LocalDeps
import com.tokidoki.app.ui.components.Screen
import com.tokidoki.app.ui.components.TCard
import com.tokidoki.app.ui.theme.Green
import com.tokidoki.app.ui.theme.InkDim
import com.tokidoki.app.ui.theme.Red

/** Log in by emailed link to share progress with the website and other devices. */
@Composable
fun AccountScreen(onBack: () -> Unit) {
    val sync = LocalDeps.current.sync
    var address by rememberSaveable { mutableStateOf("") }
    var link by rememberSaveable { mutableStateOf("") }
    Screen("Account", onBack) { pad ->
        Column(Modifier.fillMaxSize().padding(pad).padding(16.dp).verticalScroll(rememberScrollState())) {
            when {
                sync.loggedIn -> {
                    TCard(Modifier.fillMaxWidth()) {
                        Text("Logged in as", color = InkDim)
                        Text(sync.email.orEmpty(), fontSize = 20.sp, fontWeight = FontWeight.Bold)
                        Spacer(Modifier.height(6.dp))
                        Text(
                            when {
                                sync.syncing -> "Syncing…"
                                System.currentTimeMillis() - sync.lastSync in 0 until 60_000 -> "Synced just now"
                                sync.lastSync > 0 -> "Synced " + DateUtils.getRelativeTimeSpanString(sync.lastSync, System.currentTimeMillis(), DateUtils.MINUTE_IN_MILLIS).toString().lowercase()
                                else -> "Not synced yet"
                            },
                            color = InkDim,
                        )
                    }
                    Spacer(Modifier.height(12.dp))
                    Text("Your progress is saved to your account and shared with the Tokidoki website and your other devices.", color = InkDim)
                    Spacer(Modifier.height(16.dp))
                    Button(onClick = { sync.syncNow() }, enabled = !sync.syncing, modifier = Modifier.fillMaxWidth().height(52.dp)) { Text("Sync now") }
                    Spacer(Modifier.height(8.dp))
                    OutlinedButton(onClick = { sync.logOut() }, modifier = Modifier.fillMaxWidth().height(52.dp)) { Text("Log out") }
                    Text("Logging out keeps your progress on this phone.", color = InkDim, fontSize = 13.sp, modifier = Modifier.padding(top = 6.dp))
                }
                sync.heldCode != null -> {
                    Text("Almost there", fontSize = 22.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(6.dp))
                    Text("Which email address was the login link sent to?")
                    Spacer(Modifier.height(16.dp))
                    OutlinedTextField(
                        address, { address = it }, label = { Text("Email") }, singleLine = true, modifier = Modifier.fillMaxWidth(),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                    )
                    Spacer(Modifier.height(8.dp))
                    Button(onClick = { sync.finishLogin(sync.heldCode.orEmpty(), address) }, enabled = !sync.busy && address.isNotBlank(), modifier = Modifier.fillMaxWidth().height(52.dp)) { Text("Log in") }
                    TextButton(onClick = { sync.cancelLink() }) { Text("Cancel") }
                }
                sync.sentTo != null -> {
                    Text("Check your email", fontSize = 22.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(6.dp))
                    Text("We sent a login link to ${sync.sentTo}. Open it on this phone and tap “Open the Tokidoki app”.")
                    Spacer(Modifier.height(20.dp))
                    Text("Opened the email somewhere else? Copy the link and paste it here.", color = InkDim)
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(link, { link = it }, label = { Text("Login link") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                    Spacer(Modifier.height(8.dp))
                    Button(onClick = { sync.finishLogin(link) }, enabled = !sync.busy && link.isNotBlank(), modifier = Modifier.fillMaxWidth().height(52.dp)) { Text("Log in") }
                    TextButton(onClick = { sync.cancelLink() }) { Text("Use another email address") }
                }
                else -> {
                    Text("Log in to sync", fontSize = 22.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(6.dp))
                    Text("Keep your progress in your Tokidoki account, shared with the website and your other devices. No password: we email you a link.")
                    Spacer(Modifier.height(16.dp))
                    OutlinedTextField(
                        address, { address = it }, label = { Text("Email") }, singleLine = true, modifier = Modifier.fillMaxWidth(),
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                    )
                    Spacer(Modifier.height(8.dp))
                    Button(onClick = { sync.sendLink(address) }, enabled = !sync.busy && address.isNotBlank(), modifier = Modifier.fillMaxWidth().height(52.dp)) {
                        Text(if (sync.busy) "Sending…" else "Email me a login link")
                    }
                    Text("Use the same email as on the website. Logged in there with Google? Use your Google address.", color = InkDim, fontSize = 13.sp, modifier = Modifier.padding(top = 8.dp))
                }
            }
            sync.message?.let { Text(it, color = if (sync.error) Red else Green, modifier = Modifier.padding(top = 12.dp)) }
        }
    }
}
