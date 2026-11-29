import SwiftUI

enum KanaScript: String, CaseIterable, Identifiable {
    case hiragana = "Hiragana"
    case katakana = "Katakana"

    var id: String { rawValue }

    var kana: [Kana] {
        switch self {
        case .hiragana: return Library.shared.kana.hiragana
        case .katakana: return Library.shared.kana.katakana
        }
    }
}

/// The kana chart (tap a kana to hear it) and the way into the quiz.
struct KanaView: View {
    @State private var script = KanaScript.hiragana

    private let columns = [GridItem(.adaptive(minimum: 60), spacing: 8)]

    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                Picker("Script", selection: $script) {
                    ForEach(KanaScript.allCases) { Text($0.rawValue).tag($0) }
                }
                .pickerStyle(.segmented)

                NavigationLink {
                    KanaQuizView(script: script)
                } label: {
                    Label("Quiz me on \(script.rawValue.lowercased())", systemImage: "play.fill")
                        .font(.headline)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 6)
                }
                .buttonStyle(.borderedProminent)

                LazyVGrid(columns: columns, spacing: 8) {
                    ForEach(script.kana, id: \.kana) { kana in
                        Button {
                            Speaker.shared.speak(kana.kana)
                        } label: {
                            VStack(spacing: 2) {
                                Text(kana.kana)
                                    .font(.system(size: 26))
                                    .foregroundStyle(Theme.text)
                                Text(kana.romaji)
                                    .font(.caption)
                                    .foregroundStyle(Theme.textDim)
                            }
                            .frame(maxWidth: .infinity, minHeight: 60)
                            .background(Theme.card, in: RoundedRectangle(cornerRadius: 9))
                            .overlay(RoundedRectangle(cornerRadius: 9).stroke(Theme.border, lineWidth: 1))
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("\(kana.kana), \(kana.romaji)")
                    }
                }
            }
            .padding()
        }
        .background(Theme.background)
        .navigationTitle("Kana")
    }
}

/// One kana at a time: pick its reading out of four.
struct KanaQuizView: View {
    let script: KanaScript

    @State private var question: KanaQuestion
    @State private var picked: String?
    @State private var correct = 0
    @State private var answered = 0

    init(script: KanaScript) {
        self.script = script
        _question = State(initialValue: KanaQuiz.question(from: script.kana))
    }

    var body: some View {
        VStack(spacing: 24) {
            Text("\(correct) of \(answered) correct")
                .font(.subheadline)
                .foregroundStyle(Theme.textDim)

            Spacer()

            Text(question.kana.kana)
                .font(.system(size: 120))
                .foregroundStyle(Theme.text)
                .minimumScaleFactor(0.5)
                .lineLimit(1)

            Spacer()

            LazyVGrid(columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible())], spacing: 12) {
                ForEach(question.choices, id: \.self) { choice in
                    Button {
                        pick(choice)
                    } label: {
                        Text(choice)
                            .font(.title2.weight(.semibold))
                            .foregroundStyle(mark(choice) == nil ? Theme.text : Color.white)
                            .frame(maxWidth: .infinity, minHeight: 64)
                            .background(mark(choice) ?? Theme.card, in: RoundedRectangle(cornerRadius: 14))
                            .overlay(RoundedRectangle(cornerRadius: 14).stroke(Theme.border, lineWidth: 1))
                    }
                    .buttonStyle(.plain)
                    // Not .disabled: that would fade the green and red marks.
                    .allowsHitTesting(picked == nil)
                }
            }
        }
        .padding()
        .background(Theme.background)
        .navigationTitle("\(script.rawValue) quiz")
        .navigationBarTitleDisplayMode(.inline)
    }

    /// Once answered: green for the right reading, red for a wrong pick.
    private func mark(_ choice: String) -> Color? {
        guard let picked else { return nil }
        if choice == question.kana.romaji { return Theme.green }
        if choice == picked { return Theme.red }
        return nil
    }

    private func pick(_ choice: String) {
        guard picked == nil else { return }
        picked = choice
        answered += 1
        let right = choice == question.kana.romaji
        if right { correct += 1 }
        Speaker.shared.speak(question.kana.kana)
        // A wrong answer stays up longer, so the right one can sink in.
        DispatchQueue.main.asyncAfter(deadline: .now() + (right ? 0.7 : 1.6)) {
            question = KanaQuiz.question(from: script.kana, avoiding: question.kana)
            picked = nil
        }
    }
}
