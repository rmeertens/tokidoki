import SwiftUI
import UIKit

/// The site's colours (style.css), light and dark.
enum Theme {
    static let background = Color(light: 0xF6F0E4, dark: 0x16141B)
    static let card = Color(light: 0xFFFAF1, dark: 0x211E28)
    static let input = Color(light: 0xEFE5D3, dark: 0x2D2937)
    static let text = Color(light: 0x2B2320, dark: 0xEFE8DE)
    static let textDim = Color(light: 0x6C5D53, dark: 0xA59C93)
    static let border = Color(light: 0xE5D6BF, dark: 0x35303F)
    static let accent = Color(light: 0x3A57A6, dark: 0x8EA7FF)
    static let salmon = Color(light: 0xE8643F, dark: 0xFF8A65)
    static let green = Color(light: 0x00A383, dark: 0x00A383)
    static let red = Color(light: 0xE74C3C, dark: 0xE74C3C)
}

extension Color {
    init(light: UInt32, dark: UInt32) {
        self.init(uiColor: UIColor { traits in
            UIColor(hex: traits.userInterfaceStyle == .dark ? dark : light)
        })
    }
}

extension UIColor {
    convenience init(hex: UInt32) {
        self.init(
            red: CGFloat((hex >> 16) & 0xFF) / 255,
            green: CGFloat((hex >> 8) & 0xFF) / 255,
            blue: CGFloat(hex & 0xFF) / 255,
            alpha: 1
        )
    }
}

/// The rounded card most content sits on.
struct CardBackground: ViewModifier {
    func body(content: Content) -> some View {
        content
            .padding(16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Theme.card, in: RoundedRectangle(cornerRadius: 14))
            .overlay(RoundedRectangle(cornerRadius: 14).stroke(Theme.border, lineWidth: 1))
    }
}

extension View {
    func card() -> some View { modifier(CardBackground()) }
}
