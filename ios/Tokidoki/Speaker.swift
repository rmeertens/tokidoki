import AVFoundation

/// Reads Japanese aloud with the system voice.
final class Speaker {
    static let shared = Speaker()

    private let synthesizer = AVSpeechSynthesizer()

    /// `text` may carry furigana markup: the readings are what is spoken.
    func speak(_ text: String, slow: Bool = false) {
        // Play even when the phone is on silent, as a recording would.
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: .duckOthers)
        synthesizer.stopSpeaking(at: .immediate)
        let utterance = AVSpeechUtterance(string: Furigana.kana(text))
        utterance.voice = AVSpeechSynthesisVoice(language: "ja-JP")
        utterance.rate = AVSpeechUtteranceDefaultSpeechRate * (slow ? 0.6 : 0.9)
        synthesizer.speak(utterance)
    }
}
