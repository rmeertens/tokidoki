import Foundation

/// A piece of Japanese text: `base` with an optional `reading` shown above it.
struct RubySegment: Equatable, Hashable {
    let base: String
    let reading: String?
}

/// The site's furigana markup: a run of kanji followed by its reading in
/// square brackets, `漢字[かんじ]`.
enum Furigana {
    static func isKanji(_ c: Character) -> Bool {
        let scalars = c.unicodeScalars
        guard scalars.count == 1, let s = scalars.first else { return false }
        return (0x4E00...0x9FFF).contains(s.value) || s.value == 0x3005 // 々
    }

    /// The text cut into kanji runs with their readings and the plain text
    /// between them.
    static func segments(_ text: String) -> [RubySegment] {
        let chars = Array(text)
        var out: [RubySegment] = []
        var plain = ""
        var i = 0
        while i < chars.count {
            guard isKanji(chars[i]) else {
                plain.append(chars[i])
                i += 1
                continue
            }
            var j = i
            while j < chars.count, isKanji(chars[j]) { j += 1 }
            if j < chars.count, chars[j] == "[",
               let close = chars[j...].firstIndex(of: "]"), close > j + 1 {
                if !plain.isEmpty {
                    out.append(RubySegment(base: plain, reading: nil))
                    plain = ""
                }
                out.append(RubySegment(base: String(chars[i..<j]), reading: String(chars[(j + 1)..<close])))
                i = close + 1
            } else {
                plain.append(contentsOf: chars[i..<j])
                i = j
            }
        }
        if !plain.isEmpty { out.append(RubySegment(base: plain, reading: nil)) }
        return out
    }

    /// The segments cut further into the pieces a line may break between:
    /// Japanese breaks after any character, a Latin word stays whole.
    static func units(_ text: String) -> [RubySegment] {
        var out: [RubySegment] = []
        for segment in segments(text) {
            guard segment.reading == nil else {
                out.append(segment)
                continue
            }
            var word = ""
            for c in segment.base {
                if c.isASCII, c.isLetter || c.isNumber || c == "'" {
                    word.append(c)
                } else {
                    if !word.isEmpty {
                        out.append(RubySegment(base: word, reading: nil))
                        word = ""
                    }
                    out.append(RubySegment(base: String(c), reading: nil))
                }
            }
            if !word.isEmpty { out.append(RubySegment(base: word, reading: nil)) }
        }
        return out
    }

    /// The units grouped into the boxes a line may break between: closing
    /// punctuation stays with what it follows, an opening bracket with what
    /// it precedes, so no line starts with 。 or ends with 「.
    static func boxes(_ text: String) -> [[RubySegment]] {
        var out: [[RubySegment]] = []
        var joinNext = false
        for unit in units(text) {
            let first = unit.reading == nil ? unit.base.first : nil
            if !out.isEmpty, joinNext || first.map(closing.contains) == true {
                out[out.count - 1].append(unit)
            } else {
                out.append([unit])
            }
            joinNext = first.map(opening.contains) == true
        }
        return out
    }

    private static let closing: Set<Character> = [
        "。", "、", "，", "．", "？", "！", "?", "!", ",", ".", "」", "』", "）", ")", "】", "〉", "》",
        "…", "‥", "ー", "〜", "～", "・", "：", "；", "”", "’", "♪",
    ]
    private static let opening: Set<Character> = ["「", "『", "（", "(", "【", "〈", "《", "“", "‘"]

    /// The text without its readings: 漢字
    static func plain(_ text: String) -> String {
        segments(text).map(\.base).joined()
    }

    /// The text with every kanji run replaced by its reading: かんじ
    static func kana(_ text: String) -> String {
        segments(text).map { $0.reading ?? $0.base }.joined()
    }
}
