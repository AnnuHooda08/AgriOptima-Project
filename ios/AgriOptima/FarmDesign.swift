import SwiftUI

extension FarmTool {
    var tileInk: Color {
        switch self {
        case .suitability: adaptiveColor(light: 0x254D34, dark: 0xC4E9BB)
        case .yield: adaptiveColor(light: 0x65431B, dark: 0xF4D693)
        case .market: adaptiveColor(light: 0x205364, dark: 0xB7DFE8)
        case .loss: adaptiveColor(light: 0x753E33, dark: 0xF6C7B8)
        }
    }

    var tilePaper: Color {
        switch self {
        case .suitability: adaptiveColor(light: 0xE1EBDD, dark: 0x21392B)
        case .yield: adaptiveColor(light: 0xF7E9CC, dark: 0x3A3221)
        case .market: adaptiveColor(light: 0xE0EDF1, dark: 0x21373E)
        case .loss: adaptiveColor(light: 0xF5E5DE, dark: 0x412D29)
        }
    }

    private func adaptiveColor(light: UInt32, dark: UInt32) -> Color {
        Color(uiColor: UIColor { traits in
            let hex = traits.userInterfaceStyle == .dark ? dark : light
            return UIColor(red: CGFloat((hex >> 16) & 255) / 255,
                           green: CGFloat((hex >> 8) & 255) / 255,
                           blue: CGFloat(hex & 255) / 255, alpha: 1)
        })
    }

    var shortDescription: String {
        switch self {
        case .suitability: "Find what to plant"
        case .yield: "Estimate your harvest"
        case .market: "Check price forecasts"
        case .loss: "Estimate harvest loss"
        }
    }
}

struct PhotoBackdrop: View {
    let asset: String
    var alignment: Alignment = .center

    var body: some View {
        GeometryReader { geometry in
            Image(asset)
                .resizable().scaledToFill()
                .frame(width: geometry.size.width, height: geometry.size.height, alignment: alignment)
                .clipped()
        }
        .accessibilityHidden(true)
    }
}

struct FieldPhotoCard<Content: View>: View {
    var asset = "Fields"
    var height: CGFloat = 200
    var photoAlignment: Alignment = .center
    @ViewBuilder var content: Content

    var body: some View {
        VStack(alignment: .leading) {
            Spacer(minLength: 30)
            content
        }
        .padding(22)
        .foregroundStyle(.white)
        .frame(maxWidth: .infinity, minHeight: height, alignment: .leading)
        .background {
            PhotoBackdrop(asset: asset, alignment: photoAlignment)
            LinearGradient(
                stops: [.init(color: .black.opacity(0.06), location: 0),
                        .init(color: Theme.forest.opacity(0.88), location: 0.74),
                        .init(color: Theme.forest, location: 1)],
                startPoint: .top, endPoint: .bottom
            )
        }
        .clipShape(RoundedRectangle(cornerRadius: 28))
    }
}

struct PressTile: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.975 : 1)
            .opacity(configuration.isPressed ? 0.88 : 1)
            .animation(reduceMotion ? nil : .easeOut(duration: 0.18), value: configuration.isPressed)
    }
}

struct ToolsHome: View {
    @Environment(AppStore.self) private var store
    @Environment(\.appLanguage) private var language
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var revealed = false
    var openWeather: () -> Void

    var body: some View {
        Screen {
            HStack(spacing: 11) {
                Image(systemName: "leaf.fill")
                    .font(.headline).foregroundStyle(Theme.gold)
                    .frame(width: 42, height: 42)
                    .background(Theme.forest, in: RoundedRectangle(cornerRadius: 15))
                    .accessibilityHidden(true)
                Text("AgriOptima")
                    .font(.system(.title2, design: .rounded, weight: .bold))
                    .accessibilityAddTraits(.isHeader)
                Spacer(minLength: 4)
                LanguageMenu()
                Button(action: openWeather) {
                    Image(systemName: "cloud.sun")
                        .font(.title3.weight(.semibold))
                        .foregroundStyle(Theme.accent)
                        .frame(width: 44, height: 44)
                        .background(Theme.panel, in: Circle())
                        .overlay { Circle().strokeBorder(Theme.line) }
                }
                .buttonStyle(PressTile())
                .accessibilityLabel("District weather")
            }

            FieldPhotoCard(asset: "FarmHero", height: 268, photoAlignment: .top) {
                VStack(alignment: .leading, spacing: 12) {
                    Label("\(language.name(store.farm.district)), \(language.name(store.farm.state))", systemImage: "mappin.circle.fill")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(Theme.gold)
                    Text("Plan your next crop")
                        .font(.system(.largeTitle, design: .serif, weight: .semibold))
                        .accessibilityAddTraits(.isHeader)
                    NavigationLink(value: FarmTool.suitability) {
                        Label("Find suitable crops", systemImage: "arrow.up.right")
                            .font(.subheadline.weight(.bold))
                            .foregroundStyle(Theme.forest)
                            .padding(.horizontal, 15).padding(.vertical, 12)
                            .background(Theme.gold, in: Capsule())
                    }
                    .buttonStyle(PressTile())
                }
            }
            .opacity(revealed || reduceMotion ? 1 : 0)
            .offset(y: revealed || reduceMotion ? 0 : 8)

            Text("Farm tools").font(.system(.title2, design: .serif, weight: .semibold))
                .accessibilityAddTraits(.isHeader)

            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 10),
                                    count: typeSize.isAccessibilitySize ? 1 : 2), spacing: 10) {
                ForEach(FarmTool.allCases) { tool in
                    NavigationLink(value: tool) { ToolTile(tool: tool) }
                        .buttonStyle(PressTile())
                }
            }

            if let result = store.records.first {
                NavigationLink {
                    ResultScreen(id: result.id)
                } label: {
                    Card {
                        HStack(spacing: 13) {
                            let photo = CropPhotoCredit.key(for: result.crop)
                            if CropPhotoCredit.all[photo] != nil {
                                PhotoBackdrop(asset: "Crop-\(photo)")
                                    .frame(width: 64, height: 64)
                                    .clipShape(RoundedRectangle(cornerRadius: 14))
                            }
                            VStack(alignment: .leading, spacing: 4) {
                                Text("Latest estimate").font(.footnote.weight(.semibold)).foregroundStyle(Theme.accent)
                                Text(language.name(result.crop)).font(.system(.title3, design: .serif, weight: .semibold))
                                Text(language.text(result.tool.title)).font(.subheadline).foregroundStyle(.secondary)
                            }
                            Spacer()
                            Image(systemName: "arrow.right").foregroundStyle(Theme.accent).accessibilityHidden(true)
                        }
                    }
                    .foregroundStyle(.primary)
                }
                .buttonStyle(PressTile())
            }
        }
        .toolbar(.hidden, for: .navigationBar)
        .onAppear {
            withAnimation(reduceMotion ? nil : .easeOut(duration: 0.34)) { revealed = true }
        }
        .navigationDestination(for: FarmTool.self) { tool in
            switch tool {
            case .suitability, .yield: FieldToolScreen(tool: tool)
            case .market, .loss: CommodityScreen(tool: tool)
            }
        }
    }

}

private struct ToolTile: View {
    @Environment(\.appLanguage) private var language
    let tool: FarmTool

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Image(systemName: tool.icon)
                    .font(.title3.weight(.semibold))
                    .frame(width: 38, height: 38)
                    .background(tool.tileInk.opacity(0.12), in: RoundedRectangle(cornerRadius: 12))
                Spacer(minLength: 0)
                Image(systemName: "arrow.up.right").font(.footnote.weight(.semibold))
            }
            .accessibilityHidden(true)
            Text(language.text(tool.title)).font(.subheadline.weight(.bold))
            Text(language.text(tool.shortDescription)).font(.caption)
        }
        .foregroundStyle(tool.tileInk)
        .padding(13)
        .frame(maxWidth: .infinity, minHeight: 111, alignment: .topLeading)
        .background(tool.tilePaper, in: RoundedRectangle(cornerRadius: 20))
        .overlay { RoundedRectangle(cornerRadius: 20).strokeBorder(tool.tileInk.opacity(0.13)) }
        .accessibilityElement(children: .combine)
    }
}

struct ToolHeading: View {
    @Environment(\.appLanguage) private var language
    let tool: FarmTool

    private var photo: String {
        switch tool {
        case .suitability: "FieldShoots"
        case .yield: "Fields"
        case .market, .loss: "FieldHarvest"
        }
    }

    var body: some View {
        FieldPhotoCard(asset: photo, height: 143) {
            HStack(alignment: .bottom, spacing: 12) {
                Image(systemName: tool.icon)
                    .font(.headline.weight(.semibold))
                    .foregroundStyle(Theme.forest)
                    .frame(width: 42, height: 42)
                    .background(Theme.gold, in: RoundedRectangle(cornerRadius: 14))
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 4) {
                    Text(language.text(tool.title)).font(.system(.title2, design: .serif, weight: .semibold))
                        .accessibilityAddTraits(.isHeader)
                    Text(language.text(tool.subtitle)).font(.subheadline)
                }
            }
        }
    }
}

struct RainfallScene: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let amount: Double
    let baseline: Double

    private var skyIcon: String {
        if amount > baseline + 20 { return "cloud.rain.fill" }
        if amount < baseline - 20 || amount == 0 { return "sun.max.fill" }
        return "cloud.sun.fill"
    }

    var body: some View {
        ZStack(alignment: .topTrailing) {
            PhotoBackdrop(asset: "Fields")
            Rectangle().fill(Color(red: 0.12, green: 0.25, blue: 0.36).opacity(min(0.65, amount / 1700)))
            if amount > baseline + 20 {
                Canvas { context, size in
                    var streaks = Path()
                    let count = min(34, 8 + Int(amount / 48))
                    for index in 0..<count {
                        let x = Double((index * 379) % 991) / 991 * size.width
                        let y = Double((index * 173) % 997) / 997 * size.height
                        streaks.move(to: CGPoint(x: x, y: y))
                        streaks.addLine(to: CGPoint(x: x - 5, y: y + 12))
                    }
                    context.stroke(streaks, with: .color(.white.opacity(0.48)), lineWidth: 1)
                }
                .transition(.opacity)
            }
            Image(systemName: skyIcon)
                .font(.title2.weight(.medium)).foregroundStyle(Theme.gold)
                .padding(11)
                .background(Theme.forest.opacity(0.85), in: Circle())
                .contentTransition(reduceMotion ? .identity : .symbolEffect(.replace))
                .padding(10)
        }
        .frame(height: 106)
        .animation(reduceMotion ? nil : .easeInOut(duration: 0.25), value: skyIcon)
        .clipShape(RoundedRectangle(cornerRadius: 15))
        .accessibilityHidden(true)
    }
}
