import Foundation
import SwiftUI

/// The flashcards' SRS states, kept on the device.
final class ProgressStore: ObservableObject {
    @Published private(set) var cards: [String: CardState] = [:]

    private let defaults: UserDefaults
    private let key = "tokidoki_srs"

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        if let data = defaults.data(forKey: key),
           let saved = try? JSONDecoder().decode([String: CardState].self, from: data) {
            cards = saved
        }
    }

    func grade(_ id: String, _ grade: Grade) {
        cards[id] = SRS.grade(cards[id] ?? CardState(), grade)
        if let data = try? JSONEncoder().encode(cards) {
            defaults.set(data, forKey: key)
        }
    }
}
