package com.tokidoki.app

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.navigation.NavBackStackEntry
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.tokidoki.app.data.Repository
import com.tokidoki.app.data.Speaker
import com.tokidoki.app.data.Srs
import com.tokidoki.app.ui.components.AppDeps
import com.tokidoki.app.ui.components.LocalDeps
import com.tokidoki.app.ui.screens.*
import com.tokidoki.app.ui.theme.TokidokiTheme

class MainActivity : ComponentActivity() {
    private lateinit var speaker: Speaker

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        speaker = Speaker(this)
        val app = application as TokidokiApp
        val deps = AppDeps(Repository(applicationContext), app.srs, speaker, app.sync)
        handleLink(intent)
        setContent {
            TokidokiTheme {
                CompositionLocalProvider(LocalDeps provides deps) { App() }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleLink(intent)
    }

    /** tokidoki://login?oobCode=… — where the emailed login link ends up (app-login.html). */
    private fun handleLink(intent: Intent?) {
        val data = intent?.data ?: return
        if (data.scheme == "tokidoki" && data.host == "login") {
            (application as TokidokiApp).sync.finishLogin(data.toString())
            intent.data = null
        }
    }

    override fun onStart() {
        super.onStart()
        (application as TokidokiApp).sync.syncIfDue()
    }

    override fun onStop() {
        (application as TokidokiApp).sync.syncNow(onlyIfPending = true)
        super.onStop()
    }

    override fun onDestroy() {
        speaker.shutdown()
        super.onDestroy()
    }
}

private fun NavBackStackEntry.arg(name: String): String = arguments?.getString(name).orEmpty()

@androidx.compose.runtime.Composable
private fun App() {
    val nav = rememberNavController()
    val back: () -> Unit = { nav.popBackStack() }
    val open: (String) -> Unit = { nav.navigate(it) }
    val sync = LocalDeps.current.sync
    // An emailed login link opened the app: show how the login went.
    androidx.compose.runtime.LaunchedEffect(sync.linkOpened) {
        if (sync.linkOpened > 0 && nav.currentDestination?.route != "account") nav.navigate("account")
    }
    NavHost(nav, startDestination = "home") {
        composable("home") { HomeScreen(open) }
        composable("progress") { ProgressScreen(back) }
        composable("account") { AccountScreen(back) }
        composable("kana") { KanaScreen(back) { open("kana/quiz/$it") } }
        composable("kana/quiz/{script}") { KanaQuizScreen(it.arg("script"), back) }
        composable("kanji") { KanjiScreen(back) { level, dir -> open("kanji/$level/$dir") } }
        composable("kanji/{level}/{dir}") { KanjiQuizScreen(it.arg("level"), it.arg("dir"), back) }
        composable("vocab") { VocabScreen(back) { open("vocab/cards/$it") } }
        composable("vocab/cards/{level}") { VocabCardsScreen(it.arg("level"), back) }
        composable("conj/{kind}") { e -> val kind = e.arg("kind"); ConjChunksScreen(kind, back) { open("conj/$kind/$it") } }
        composable("conj/{kind}/{chunk}") { ConjDrillScreen(it.arg("kind"), it.arg("chunk"), back) }
        composable("particles") { ParticlesScreen(back) }
        composable("sentences") { SentenceChunksScreen(back) { id, dir -> open("sentences/$id/$dir") } }
        composable("sentences/{id}/{dir}") { SentenceDeckScreen(it.arg("id"), it.arg("dir"), back) }
        composable("stories") { StoryListScreen(false, back) { open("story/$it") } }
        composable("memes") { StoryListScreen(true, back) { open("story/$it") } }
        composable("story/{id}") { StoryReaderScreen(it.arg("id"), back) }
        composable("news") { NewsListScreen(back) { open("news/" + android.net.Uri.encode(it)) } }
        composable("news/{arg}") { NewsStoryScreen(it.arg("arg"), back) }
        composable("phrases") { PhraseCategoriesScreen(back) { open("phrases/$it") } }
        composable("phrases/{id}") { PhraseCategoryScreen(it.arg("id"), back) }
        composable("tourist") { TouristScreen(back) }
    }
}
