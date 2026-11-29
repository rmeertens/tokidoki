import SwiftUI

/// The phrase categories, by group.
struct PhrasesView: View {
    private let data = Library.shared.phrases

    var body: some View {
        List {
            ForEach(data.groups) { group in
                Section(group.title) {
                    ForEach(data.categories(in: group)) { category in
                        NavigationLink {
                            PhraseListView(category: category)
                        } label: {
                            HStack(spacing: 12) {
                                Text(category.emoji)
                                    .font(.title2)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(category.titleEn)
                                        .font(.headline)
                                        .foregroundStyle(Theme.text)
                                    if category.title != category.titleEn {
                                        Text(Furigana.plain(category.title))
                                            .font(.subheadline)
                                            .foregroundStyle(Theme.textDim)
                                    }
                                }
                            }
                            .padding(.vertical, 2)
                        }
                        .listRowBackground(Theme.card)
                    }
                }
            }
        }
        .scrollContentBackground(.hidden)
        .background(Theme.background)
        .navigationTitle("Phrases")
    }
}

/// One category's phrases. Furigana and English can be switched off.
struct PhraseListView: View {
    let category: PhraseCategory

    @AppStorage("tokidoki_phrases_furigana") private var showFurigana = true
    @AppStorage("tokidoki_phrases_english") private var showEnglish = true

    var body: some View {
        ScrollView {
            LazyVStack(alignment: .leading, spacing: 12) {
                if !category.blurb.isEmpty {
                    Text(category.blurb)
                        .font(.subheadline)
                        .foregroundStyle(Theme.textDim)
                }
                ForEach(Array(category.phrases.enumerated()), id: \.offset) { _, phrase in
                    PhraseCard(phrase: phrase, showFurigana: showFurigana, showEnglish: showEnglish)
                }
            }
            .padding()
        }
        .background(Theme.background)
        .navigationTitle(category.titleEn)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Menu {
                    Toggle("Furigana", isOn: $showFurigana)
                    Toggle("English", isOn: $showEnglish)
                } label: {
                    Label("Show", systemImage: "textformat.size")
                }
            }
        }
    }
}

struct PhraseCard: View {
    let phrase: Phrase
    let showFurigana: Bool
    let showEnglish: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .top, spacing: 8) {
                FuriganaText(text: phrase.jp, showFurigana: showFurigana)
                    .frame(maxWidth: .infinity, alignment: .leading)
                Button {
                    Speaker.shared.speak(phrase.jp)
                } label: {
                    Image(systemName: "speaker.wave.2.fill")
                }
                .accessibilityLabel("Listen")
                Button {
                    Speaker.shared.speak(phrase.jp, slow: true)
                } label: {
                    Image(systemName: "tortoise.fill")
                }
                .accessibilityLabel("Listen slowly")
            }
            .buttonStyle(.borderless)

            if let romaji = phrase.ro {
                Text(romaji)
                    .font(.subheadline.italic())
                    .foregroundStyle(Theme.salmon)
            }
            if showEnglish {
                Text(phrase.en)
                    .font(.body)
                    .foregroundStyle(Theme.text)
                if let note = phrase.note {
                    Text(note)
                        .font(.footnote)
                        .foregroundStyle(Theme.textDim)
                }
            }
        }
        .card()
    }
}
