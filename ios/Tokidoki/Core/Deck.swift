import Foundation

/// Which words of a level to study now.
enum Deck {
    static func cardID(_ level: Level, _ word: Word) -> String {
        "vocab:\(level.rawValue):\(word.kanji):\(word.kana)"
    }

    struct Counts: Equatable {
        /// Seen before and due again.
        var due = 0
        /// Never studied.
        var new = 0
        /// Seen before, not due yet.
        var waiting = 0
    }

    static func counts(_ words: [Word], level: Level, states: [String: CardState], now: Date = Date()) -> Counts {
        var counts = Counts()
        for word in words {
            if let state = states[cardID(level, word)] {
                if state.isDue(now: now) { counts.due += 1 } else { counts.waiting += 1 }
            } else {
                counts.new += 1
            }
        }
        return counts
    }

    /// The due words, longest overdue first, then up to `newLimit` new ones in
    /// list order.
    static func session(
        _ words: [Word], level: Level, states: [String: CardState], newLimit: Int = 10, now: Date = Date()
    ) -> [Word] {
        var due: [(word: Word, at: Date)] = []
        var new: [Word] = []
        for word in words {
            if let state = states[cardID(level, word)] {
                if state.isDue(now: now) { due.append((word, state.nextReview)) }
            } else if new.count < newLimit {
                new.append(word)
            }
        }
        due.sort { $0.at < $1.at }
        return due.map(\.word) + new
    }
}
