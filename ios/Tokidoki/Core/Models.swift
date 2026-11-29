import Foundation

struct Kana: Codable, Hashable {
    let kana: String
    let romaji: String
}

struct KanaData: Codable {
    let hiragana: [Kana]
    let katakana: [Kana]
}

enum Level: String, CaseIterable, Identifiable, Codable {
    case n5, n4, n3

    var id: String { rawValue }
    var title: String { rawValue.uppercased() }
}

struct Word: Codable, Hashable {
    /// The word as it is usually written (kana only for words without kanji).
    let kanji: String
    let kana: String
    let meaning: String
}

struct Phrase: Codable, Hashable {
    /// With furigana markup, see `Furigana`.
    let jp: String
    let en: String
    let ro: String?
    let note: String?
}

struct PhraseGroup: Codable, Identifiable, Hashable {
    let id: String
    let title: String
}

struct PhraseCategory: Codable, Identifiable, Hashable {
    let id: String
    let group: String
    let emoji: String
    /// With furigana markup.
    let title: String
    let titleEn: String
    let blurb: String
    let phrases: [Phrase]
}

struct PhraseData: Codable {
    let groups: [PhraseGroup]
    let categories: [PhraseCategory]

    func categories(in group: PhraseGroup) -> [PhraseCategory] {
        categories.filter { $0.group == group.id }
    }
}

/// Everything the app ships with: the JSON files in `Data/`, written from the
/// site's data by `scripts/build_ios_data.mjs`.
struct Library {
    let kana: KanaData
    let words: [Level: [Word]]
    let phrases: PhraseData

    init(directory: URL) throws {
        func decode<T: Decodable>(_ name: String) throws -> T {
            let data = try Data(contentsOf: directory.appendingPathComponent(name))
            return try JSONDecoder().decode(T.self, from: data)
        }
        kana = try decode("kana.json")
        let byLevel: [String: [Word]] = try decode("vocab.json")
        var words: [Level: [Word]] = [:]
        for level in Level.allCases { words[level] = byLevel[level.rawValue] ?? [] }
        self.words = words
        phrases = try decode("phrases.json")
    }

    func words(_ level: Level) -> [Word] { words[level] ?? [] }
}
