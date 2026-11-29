import Foundation

/// A flashcard's spaced-repetition state. Same fields and rules as the site's
/// SRS (`gradeCard` in app.js), with `nextReview` as a date.
struct CardState: Codable, Equatable {
    var easeFactor: Double = 2.5
    /// Days until the next review.
    var interval: Int = 0
    var repetitions: Int = 0
    var nextReview: Date = .distantPast

    func isDue(now: Date = Date()) -> Bool { now >= nextReview }
}

enum Grade: Int {
    case again = 1
    case good = 3
    case easy = 4
}

enum SRS {
    static func grade(_ state: CardState, _ grade: Grade, now: Date = Date()) -> CardState {
        var next = state
        if grade == .again {
            next.repetitions = 0
            next.interval = 0
            next.nextReview = now
            return next
        }
        switch next.repetitions {
        case 0: next.interval = 1
        case 1: next.interval = 3
        default:
            let multiplier = grade == .good ? next.easeFactor : next.easeFactor * 1.3
            next.interval = Int((Double(next.interval) * multiplier).rounded())
        }
        next.repetitions += 1
        let miss = Double(4 - grade.rawValue)
        let ease = next.easeFactor + (0.1 - miss * (0.08 + miss * 0.02))
        next.easeFactor = max(1.3, (ease * 100).rounded() / 100)
        next.nextReview = now.addingTimeInterval(Double(next.interval) * 86_400)
        return next
    }
}
