import SwiftUI

/// Japanese text with its readings above the kanji, wrapping like a paragraph.
struct FuriganaText: View {
    let text: String
    var showFurigana = true
    var size: CGFloat = 20

    var body: some View {
        let units = Furigana.units(text)
        FlowLayout(lineSpacing: showFurigana ? 2 : 6) {
            ForEach(Array(units.enumerated()), id: \.offset) { _, unit in
                VStack(spacing: 0) {
                    if showFurigana {
                        Text(unit.reading ?? " ")
                            .font(.system(size: size * 0.5))
                            .foregroundStyle(Theme.textDim)
                    }
                    Text(unit.base)
                        .font(.system(size: size))
                        .foregroundStyle(Theme.text)
                }
                .fixedSize()
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Furigana.plain(text))
    }
}

/// Lays its subviews out left to right, starting a new line when one is full.
struct FlowLayout: Layout {
    var lineSpacing: CGFloat = 4

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        arrange(subviews, width: proposal.width ?? .infinity).size
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let origins = arrange(subviews, width: bounds.width).origins
        for (index, subview) in subviews.enumerated() {
            let origin = origins[index]
            subview.place(
                at: CGPoint(x: bounds.minX + origin.x, y: bounds.minY + origin.y),
                anchor: .topLeading,
                proposal: .unspecified
            )
        }
    }

    private func arrange(_ subviews: Subviews, width: CGFloat) -> (origins: [CGPoint], size: CGSize) {
        var origins: [CGPoint] = []
        var x: CGFloat = 0
        var y: CGFloat = 0
        var lineHeight: CGFloat = 0
        var widest: CGFloat = 0
        for subview in subviews {
            let size = subview.sizeThatFits(.unspecified)
            if x > 0, x + size.width > width {
                x = 0
                y += lineHeight + lineSpacing
                lineHeight = 0
            }
            origins.append(CGPoint(x: x, y: y))
            x += size.width
            lineHeight = max(lineHeight, size.height)
            widest = max(widest, x)
        }
        return (origins, CGSize(width: widest, height: y + lineHeight))
    }
}
