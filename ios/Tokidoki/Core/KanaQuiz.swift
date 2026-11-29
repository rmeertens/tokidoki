import Foundation

struct KanaQuestion: Equatable {
    let kana: Kana
    /// The answer and three other readings, shuffled.
    let choices: [String]
}

enum KanaQuiz {
    static func question<G: RandomNumberGenerator>(
        from pool: [Kana], avoiding last: Kana? = nil, using rng: inout G
    ) -> KanaQuestion {
        let candidates = pool.filter { $0 != last }
        let kana = (candidates.isEmpty ? pool : candidates).randomElement(using: &rng)!
        // ぢ and じ are both "ji": a reading is offered once, never as a wrong choice.
        var others = Array(Set(pool.map(\.romaji)).subtracting([kana.romaji])).sorted()
        others.shuffle(using: &rng)
        var choices = Array(others.prefix(3)) + [kana.romaji]
        choices.shuffle(using: &rng)
        return KanaQuestion(kana: kana, choices: choices)
    }

    static func question(from pool: [Kana], avoiding last: Kana? = nil) -> KanaQuestion {
        var rng = SystemRandomNumberGenerator()
        return question(from: pool, avoiding: last, using: &rng)
    }
}
