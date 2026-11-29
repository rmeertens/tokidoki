import SwiftUI

/// Japanese text with its readings above the kanji, wrapping like a paragraph.
struct FuriganaText: View {
    let text: String
    var showFurigana = true
    var size: CGFloat = 20

    var body: some View {
        let boxes = Furigana.boxes(text)
        FlowLayout(lineSpacing: 6) {
            ForEach(Array(boxes.enumerated()), id: \.offset) { _, box in
                HStack(alignment: .bottom, spacing: 0) {
                    ForEach(Array(box.enumerated()), id: \.offset) { _, unit in
                        VStack(spacing: 0) {
                            if showFurigana, let reading = unit.reading {
                                Text(reading)
                                    .font(.system(size: size * 0.5))
                                    .foregroundStyle(Theme.textDim)
                            }
                            Text(unit.base)
                                .font(.system(size: size))
                                .foregroundStyle(Theme.text)
                        }
                    }
                }
                .fixedSize()
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Furigana.plain(text))
    }
}

/// Lays its subviews out left to right, starting a new line when one is
/// full. The subviews of a line sit on its bottom edge, so text with a
/// reading above it lines up with text without one.
struct FlowLayout: Layout {
    var lineSpacing: CGFloat = 4

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        arrange(subviews, width: proposal.width ?? .infinity).size
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let corners = arrange(subviews, width: bounds.width).corners
        for (index, subview) in subviews.enumerated() {
            let corner = corners[index]
            subview.place(
                at: CGPoint(x: bounds.minX + corner.x, y: bounds.minY + corner.y),
                anchor: .bottomLeading,
                proposal: .unspecified
            )
        }
    }

    /// Each subview's bottom-left corner, and the size of the whole.
    private func arrange(_ subviews: Subviews, width: CGFloat) -> (corners: [CGPoint], size: CGSize) {
        var corners: [CGPoint] = []
        var line: [CGFloat] = []
        var x: CGFloat = 0
        var y: CGFloat = 0
        var lineHeight: CGFloat = 0
        var widest: CGFloat = 0
        func endLine() {
            corners += line.map { CGPoint(x: $0, y: y + lineHeight) }
            line = []
        }
        for subview in subviews {
            let size = subview.sizeThatFits(.unspecified)
            if x > 0, x + size.width > width {
                endLine()
                x = 0
                y += lineHeight + lineSpacing
                lineHeight = 0
            }
            line.append(x)
            x += size.width
            lineHeight = max(lineHeight, size.height)
            widest = max(widest, x)
        }
        endLine()
        return (corners, CGSize(width: widest, height: y + lineHeight))
    }
}
