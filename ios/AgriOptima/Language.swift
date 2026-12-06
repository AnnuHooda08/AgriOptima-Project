import SwiftUI

enum AppLanguage: String, CaseIterable, Identifiable {
    case en, hi, pa

    var id: Self { self }
    var locale: Locale { Locale(identifier: rawValue) }

    var title: String {
        switch self {
        case .en: "English"
        case .hi: "हिन्दी"
        case .pa: "ਪੰਜਾਬੀ"
        }
    }

    func text(_ key: String) -> String {
        guard self != .en,
              let directory = Bundle.main.path(forResource: rawValue, ofType: "lproj"),
              let bundle = Bundle(path: directory)
        else { return key }
        return bundle.localizedString(forKey: key, value: key, table: nil)
    }

    func name(_ value: String) -> String {
        ReportTranslations.all[rawValue]?.names[value.lowercased()] ?? text(value)
    }
}

private struct AppLanguageKey: EnvironmentKey {
    static let defaultValue = AppLanguage.en
}

extension EnvironmentValues {
    var appLanguage: AppLanguage {
        get { self[AppLanguageKey.self] }
        set { self[AppLanguageKey.self] = newValue }
    }
}

struct LanguageMenu: View {
    @AppStorage("appLanguage") private var language = AppLanguage.en

    var body: some View {
        Menu {
            Picker("Language", selection: $language) {
                ForEach(AppLanguage.allCases) { option in
                    Text(verbatim: option.title).tag(option)
                }
            }
        } label: {
            HStack(spacing: 5) {
                Image(systemName: "globe.asia.australia")
                Text(verbatim: language.title).font(.footnote.weight(.semibold))
                Image(systemName: "chevron.down").font(.system(size: 8, weight: .bold))
            }
            .foregroundStyle(Theme.accent)
            .padding(.horizontal, 10)
            .frame(minHeight: 44)
            .background(Theme.panel, in: Capsule())
            .overlay { Capsule().strokeBorder(Theme.line) }
        }
        .accessibilityLabel(language.text("Language"))
        .accessibilityIdentifier("app-language")
        .accessibilityValue(language.title)
    }
}
