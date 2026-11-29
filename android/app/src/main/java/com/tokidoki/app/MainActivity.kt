package com.tokidoki.app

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
        val deps = AppDeps(Repository(applicationContext), Srs(applicationContext), speaker)
        setContent {
            TokidokiTheme {
                CompositionLocalProvider(LocalDeps provides deps) { App() }
            }
        }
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
    NavHost(nav, startDestination = "home") {
        composable("home") { HomeScreen(open) }
        composable("progress") { ProgressScreen(back) }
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
