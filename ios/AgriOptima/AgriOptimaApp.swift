import SwiftUI

@main
struct AgriOptimaApp: App {
    @State private var store = AppStore()
    @State private var tab = Tab.tools
    @AppStorage("appLanguage") private var language = AppLanguage.en
    enum Tab { case tools, weather, history, profile }

    var body: some Scene {
        WindowGroup {
            TabView(selection: $tab) {
                NavigationStack { ToolsHome { tab = .weather } }
                    .tabItem { Label("Tools", systemImage: "leaf") }.tag(Tab.tools)
                NavigationStack { WeatherScreen() }
                    .tabItem { Label("Weather", systemImage: "cloud.sun") }.tag(Tab.weather)
                NavigationStack { HistoryScreen() }
                    .tabItem { Label("History", systemImage: "clock") }.tag(Tab.history)
                NavigationStack { ProfileScreen() }
                    .tabItem { Label("Profile", systemImage: "person.crop.circle") }.tag(Tab.profile)
            }
            .tint(Theme.accent)
            .environment(\.locale, language.locale)
            .environment(\.appLanguage, language)
            .environment(store)
            .task(id: store.address) { await store.restoreAccount() }
        }
    }
}

@MainActor
@Observable
final class AppStore {
    private let defaults = UserDefaults.standard
    private(set) var address: String
    private(set) var account: Account?
    private(set) var records: [ResultRecord] = []
    private(set) var accountMessage: String?
    @ObservationIgnored private var accountRevision = 0
    var farm = Farm() {
        didSet { persist(farm, name: "farm") }
    }
    var displayName = "" {
        didSet { defaults.set(displayName, forKey: key("name")) }
    }

    var api: API { get throws { try API(address: address) } }

    init() {
        #if targetEnvironment(simulator) && DEBUG
        let initialAddress = "http://localhost:5183"
        #else
        let initialAddress = Bundle.main.object(forInfoDictionaryKey: "AgriOptimaServerURL") as? String ?? ""
        #endif
        var savedAddress = defaults.string(forKey: "server")
        #if DEBUG && !targetEnvironment(simulator)
        if let previousAddress = Bundle.main.object(forInfoDictionaryKey: "AgriOptimaPreviousUSBAddress") as? String,
           !previousAddress.isEmpty, !initialAddress.isEmpty, previousAddress != initialAddress,
           savedAddress == nil || savedAddress == previousAddress {
            let oldPrefix = "agrioptima.\(previousAddress)|"
            let newPrefix = "agrioptima.\(initialAddress)|"
            for (key, value) in defaults.dictionaryRepresentation() where key.hasPrefix(oldPrefix) {
                let updated = newPrefix + key.dropFirst(oldPrefix.count)
                if defaults.object(forKey: updated) == nil { defaults.set(value, forKey: updated) }
            }
            if savedAddress == previousAddress {
                defaults.set(initialAddress, forKey: "server")
                savedAddress = initialAddress
            }
        }
        #endif
        address = savedAddress.flatMap { try? API(address: $0).base.absoluteString } ?? initialAddress
        loadLocalData()
    }

    func updateAddress(_ input: String) throws {
        let normalized = try API(address: input).base.absoluteString
        guard normalized != address else { return }
        accountRevision += 1
        address = normalized
        defaults.set(normalized, forKey: "server")
        account = nil
        accountMessage = nil
        loadLocalData()
    }

    func restoreAccount() async {
        let origin = address
        let revision = accountRevision
        guard let api = try? api else { return }
        do {
            let signedIn: Account = try await api.get("auth/me")
            try Task.checkCancellation()
            guard origin == address, revision == accountRevision else { return }
            setAccount(signedIn)
        } catch APIError.response(401, _) {
            guard origin == address, revision == accountRevision, !Task.isCancelled else { return }
            setAccount(nil)
        } catch {
            guard origin == address, revision == accountRevision, !Task.isCancelled else { return }
            accountMessage = "Account status is unavailable. Check your connection."
        }
    }

    func authenticate(email: String, password: String, signUp: Bool) async throws {
        struct Credentials: Encodable {
            let email: String
            let password: String
        }
        accountRevision += 1
        let origin = address
        let signedIn: Account = try await api.post(signUp ? "auth/signup" : "auth/login",
            Credentials(email: email.trimmingCharacters(in: .whitespacesAndNewlines), password: password))
        guard origin == address else { return }
        setAccount(signedIn)
    }

    func signOut() async throws {
        accountRevision += 1
        let origin = address
        let _: [String: Bool] = try await api.post("auth/logout", [String: String]())
        guard origin == address else { return }
        setAccount(nil)
    }

    func record(_ result: ResultRecord, for workspace: String) {
        guard workspace == self.workspace else { return }
        records.insert(result, at: 0)
        let recent = Set(records.prefix(30).map(\.id))
        records.removeAll { !$0.saved && !recent.contains($0.id) }
        persist(records, name: "results")
    }

    func toggleSaved(_ id: UUID) {
        guard let index = records.firstIndex(where: { $0.id == id }) else { return }
        records[index].saved.toggle()
        persist(records, name: "results")
    }

    var workspace: String { "\(address)|\(account?.id ?? "guest")" }

    private func setAccount(_ account: Account?) {
        accountMessage = nil
        guard self.account?.id != account?.id else { return }
        self.account = account
        loadLocalData()
    }

    private func key(_ name: String) -> String { "agrioptima.\(workspace).\(name)" }

    private func loadLocalData() {
        farm = read(Farm.self, name: "farm") ?? Farm()
        displayName = defaults.string(forKey: key("name")) ?? ""
        records = read([ResultRecord].self, name: "results") ?? []
    }

    private func read<T: Decodable>(_ type: T.Type, name: String) -> T? {
        guard let data = defaults.data(forKey: key(name)) else { return nil }
        return try? JSONDecoder().decode(type, from: data)
    }

    private func persist<T: Encodable>(_ value: T, name: String) {
        if let data = try? JSONEncoder().encode(value) {
            defaults.set(data, forKey: key(name))
        }
    }
}

enum Theme {
    static let forest = Color(red: 0.11, green: 0.22, blue: 0.16)
    static let moss = Color(red: 0.19, green: 0.32, blue: 0.24)
    static let canvas = Color(uiColor: UIColor { mode in
        mode.userInterfaceStyle == .dark ? UIColor(red: 0.068, green: 0.095, blue: 0.081, alpha: 1)
        : UIColor(red: 0.962, green: 0.958, blue: 0.928, alpha: 1)
    })
    static let panel = Color(uiColor: UIColor { mode in
        mode.userInterfaceStyle == .dark ? UIColor(red: 0.112, green: 0.146, blue: 0.125, alpha: 1)
        : UIColor(red: 1, green: 0.995, blue: 0.975, alpha: 1)
    })
    static let line = Color.primary.opacity(0.10)
    static let gold = Color(red: 0.98, green: 0.84, blue: 0.66)
    static let accent = Color(uiColor: UIColor { mode in
        mode.userInterfaceStyle == .dark ? UIColor(red: 0.68, green: 0.83, blue: 0.65, alpha: 1)
        : UIColor(red: 0.20, green: 0.36, blue: 0.25, alpha: 1)
    })
}

struct Screen<Content: View>: View {
    @ViewBuilder var content: Content

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) { content }
                .frame(maxWidth: 680)
                .padding(18)
                .frame(maxWidth: .infinity)
        }
        .background(Theme.canvas.ignoresSafeArea())
    }
}

struct Card<Content: View>: View {
    @ViewBuilder var content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: 14) { content }
            .padding(18)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Theme.panel, in: RoundedRectangle(cornerRadius: 22))
            .overlay {
                RoundedRectangle(cornerRadius: 22).strokeBorder(Theme.line).allowsHitTesting(false)
            }
    }
}

struct Notice: View {
    @Environment(\.appLanguage) private var language
    let message: String
    var body: some View {
        Label(language.text(message), systemImage: "exclamationmark.circle")
            .font(.subheadline)
            .foregroundStyle(.primary)
            .padding(12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color.orange.opacity(0.15), in: RoundedRectangle(cornerRadius: 12))
    }
}

struct LocationPicker: View {
    @Environment(\.appLanguage) private var language
    @Binding var farm: Farm
    var body: some View {
        Picker("State", selection: Binding(get: { farm.state }, set: { state in
            var updated = farm
            updated.state = state
            updated.district = Farm.districts[state]?.first ?? ""
            farm = updated
        })) {
            ForEach(Farm.districts.keys.sorted(), id: \.self) { Text(language.name($0)).tag($0) }
        }
        Picker("District", selection: $farm.district) {
            ForEach(Farm.districts[farm.state] ?? [], id: \.self) { Text(language.name($0)).tag($0) }
        }
    }
}
