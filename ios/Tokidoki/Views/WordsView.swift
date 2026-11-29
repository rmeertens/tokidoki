import SwiftUI

/// The JLPT word lists, and the way into their flashcards.
struct WordsView: View {
    @EnvironmentObject private var progress: ProgressStore
    @AppStorage("tokidoki_words_level") private var level = Level.n5
    @State private var search = ""

    private var words: [Word] { Library.shared.words(level) }

    private var shown: [Word] {
        let query = search.trimmingCharacters(in: .whitespaces).lowercased()
        guard !query.isEmpty else { return words }
        return words.filter {
            $0.kanji.contains(query) || $0.kana.contains(query) || $0.meaning.lowercased().contains(query)
        }
    }

    var body: some View {
        let counts = Deck.counts(words, level: level, states: progress.cards)
        List {
            Section {
                Picker("Level", selection: $level) {
                    ForEach(Level.allCases) { Text($0.title).tag($0) }
                }
                .pickerStyle(.segmented)
                .listRowBackground(Color.clear)
                .listRowInsets(EdgeInsets())
                .listRowSeparator(.hidden)
            }

            Section {
                NavigationLink {
                    FlashcardsView(level: level)
                } label: {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Study \(level.title) flashcards")
                            .font(.headline)
                            .foregroundStyle(Theme.accent)
                        Text("\(counts.due) due · \(counts.new) new · \(counts.waiting) learned")
                            .font(.subheadline)
                            .foregroundStyle(Theme.textDim)
                    }
                    .padding(.vertical, 4)
                }
                .listRowBackground(Theme.card)
            }

            Section("\(shown.count) words") {
                ForEach(shown, id: \.self) { word in
                    WordRow(word: word)
                        .listRowBackground(Theme.card)
                }
            }
        }
        .listSectionSpacing(.compact)
        .scrollContentBackground(.hidden)
        .background(Theme.background)
        .searchable(text: $search, placement: .navigationBarDrawer(displayMode: .always), prompt: "Japanese or English")
        .navigationTitle("Words")
    }
}

struct WordRow: View {
    let word: Word

    var body: some View {
        Button {
            Speaker.shared.speak(word.kana)
        } label: {
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(word.kanji)
                        .font(.title3)
                        .foregroundStyle(Theme.text)
                    if word.kana != word.kanji {
                        Text(word.kana)
                            .font(.footnote)
                            .foregroundStyle(Theme.textDim)
                    }
                }
                Spacer()
                Text(word.meaning)
                    .font(.subheadline)
                    .foregroundStyle(Theme.textDim)
                    .multilineTextAlignment(.trailing)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}
