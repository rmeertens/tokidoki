package com.tokidoki.app

import android.app.Application
import com.tokidoki.app.data.Srs
import com.tokidoki.app.sync.Account
import com.tokidoki.app.sync.Store
import com.tokidoki.app.sync.SyncRunner
import java.io.File

class TokidokiApp : Application() {
    lateinit var store: Store
    lateinit var srs: Srs
    lateinit var sync: SyncRunner

    override fun onCreate() {
        super.onCreate()
        store = Store(File(filesDir, "tokidoki.json"))
        srs = Srs(store)
        sync = SyncRunner(store, Account(store))
    }
}
