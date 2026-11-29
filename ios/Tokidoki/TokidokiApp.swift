import SwiftUI

@main
struct TokidokiApp: App {
    @StateObject private var progress = ProgressStore()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(progress)
                .tint(Theme.accent)
        }
    }
}

struct RootView: View {
    var body: some View {
        TabView {
            NavigationStack { KanaView() }
                .tabItem { Label("Kana", systemImage: "textformat") }
            NavigationStack { WordsView() }
                .tabItem { Label("Words", systemImage: "rectangle.stack") }
            NavigationStack { PhrasesView() }
                .tabItem { Label("Phrases", systemImage: "text.bubble") }
        }
    }
}

extension Library {
    /// The data in the app bundle.
    static let shared: Library = {
        do {
            return try Library(directory: Bundle.main.resourceURL!)
        } catch {
            fatalError("The app's data is missing or broken: \(error)")
        }
    }()
}
