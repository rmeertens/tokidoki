import SwiftUI

/// A flashcard session: the level's due words, then ten new ones. A word
/// graded Again comes back at the end of the session.
struct FlashcardsView: View {
    let level: Level

    @EnvironmentObject private var progress: ProgressStore
    @State private var queue: [Word] = []
    @State private var started = false
    @State private var revealed = false
    @State private var reviewed = 0

    var body: some View {
        VStack(spacing: 20) {
            if let word = queue.first {
                Text("\(queue.count) to go")
                    .font(.subheadline)
                    .foregroundStyle(Theme.textDim)

                Spacer()
                face(word)
                Spacer()

                if revealed {
                    HStack(spacing: 12) {
                        gradeButton("Again", Theme.red, .again, word)
                        gradeButton("Good", Theme.accent, .good, word)
                        gradeButton("Easy", Theme.green, .easy, word)
                    }
                } else {
                    Button {
                        revealed = true
                        Speaker.shared.speak(word.kana)
                    } label: {
                        Text("Show answer")
                            .font(.headline)
                            .frame(maxWidth: .infinity, minHeight: 36)
                    }
                    .buttonStyle(.borderedProminent)
                }
            } else if started {
                Spacer()
                Text(reviewed == 0 ? "Nothing to study right now" : "Done for now!")
                    .font(.title2.weight(.semibold))
                    .foregroundStyle(Theme.text)
                Text(reviewed == 0
                     ? "No \(level.title) words are due. Come back later."
                     : "You reviewed \(reviewed) \(reviewed == 1 ? "card" : "cards").")
                    .foregroundStyle(Theme.textDim)
                if !Deck.session(Library.shared.words(level), level: level, states: progress.cards).isEmpty {
                    Button("Study more") { start() }
                        .buttonStyle(.borderedProminent)
                }
                Spacer()
            }
        }
        .padding()
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Theme.background)
        .navigationTitle("\(level.title) flashcards")
        .navigationBarTitleDisplayMode(.inline)
        .onAppear { if !started { start() } }
    }

    private func face(_ word: Word) -> some View {
        VStack(spacing: 12) {
            Text(word.kanji)
                .font(.system(size: 56, weight: .medium))
                .foregroundStyle(Theme.text)
                .minimumScaleFactor(0.4)
                .lineLimit(1)
            if revealed {
                if word.kana != word.kanji {
                    Text(word.kana)
                        .font(.title2)
                        .foregroundStyle(Theme.salmon)
                }
                Text(word.meaning)
                    .font(.title3)
                    .foregroundStyle(Theme.textDim)
                    .multilineTextAlignment(.center)
                Button {
                    Speaker.shared.speak(word.kana)
                } label: {
                    Label("Listen", systemImage: "speaker.wave.2.fill")
                }
                .padding(.top, 4)
            }
        }
        .frame(maxWidth: .infinity, minHeight: 240)
        .card()
    }

    private func gradeButton(_ title: String, _ color: Color, _ grade: Grade, _ word: Word) -> some View {
        Button {
            progress.grade(Deck.cardID(level, word), grade)
            reviewed += 1
            revealed = false
            queue.removeFirst()
            if grade == .again { queue.append(word) }
        } label: {
            Text(title)
                .font(.headline)
                .frame(maxWidth: .infinity, minHeight: 36)
        }
        .buttonStyle(.borderedProminent)
        .tint(color)
    }

    private func start() {
        queue = Deck.session(Library.shared.words(level), level: level, states: progress.cards)
        revealed = false
        started = true
    }
}
