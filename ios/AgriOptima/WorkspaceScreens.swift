import SwiftUI

struct WeatherScreen: View {
    @Environment(\.appLanguage) private var language
    @Environment(AppStore.self) private var store
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var forecast: Forecast?
    @State private var message: String?

    private var location: [String] { [store.address, store.farm.state, store.farm.district] }

    var body: some View {
        Screen {
            if let forecast {
                weatherHero(forecast)
                Card {
                    Text("Upcoming forecast")
                        .font(.system(.title2, design: .serif, weight: .semibold))
                        .accessibilityAddTraits(.isHeader)
                    ForEach(Array(forecast.forecast.enumerated()), id: \.offset) { index, day in
                        if index > 0 { Divider() }
                        VStack(alignment: .leading, spacing: 8) {
                            LabeledContent(dayTitle(index), value: "\(temperature(day.low)) / \(temperature(day.high))")
                                .font(.subheadline.weight(.semibold)).monospacedDigit()
                            if let chance = day.rainChance {
                                HStack(spacing: 10) {
                                    Label("\(chance.formatted())% rain", systemImage: "drop.fill")
                                        .font(.caption.weight(.medium))
                                    ProgressView(value: min(100, max(0, chance)), total: 100)
                                        .accessibilityHidden(true)
                                }
                                .foregroundStyle(.secondary)
                            }
                        }
                    }
                }
            } else if let message {
                Card {
                    Notice(message: message)
                    Button("Try again") { Task { await reload() } }
                }
            } else {
                Card { ProgressView("Loading district weather…") }
            }
            NavigationLink {
                WeatherLocationScreen()
            } label: {
                Label("Change forecast district", systemImage: "mappin.circle")
                    .font(.subheadline.weight(.semibold))
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            .buttonStyle(.bordered)
            Text("Weather data from Open-Meteo.")
                .font(.footnote).foregroundStyle(.secondary)
        }
        .navigationTitle("Weather")
        .task(id: location) { await reload() }
        .refreshable { await reload() }
    }

    private func weatherHero(_ forecast: Forecast) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            Label("\(language.name(store.farm.district)), \(language.name(store.farm.state))", systemImage: "mappin.circle")
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(Theme.gold)
            HStack(alignment: .center) {
                Text("\(forecast.temperature.formatted(.number.precision(.fractionLength(1))))°C")
                    .font(.system(.largeTitle, design: .rounded, weight: .bold))
                    .monospacedDigit()
                    .contentTransition(.numericText())
                Spacer(minLength: 8)
                Image(systemName: forecast.icon)
                    .font(.system(size: 58, weight: .light))
                    .foregroundStyle(Theme.gold)
                    .accessibilityHidden(true)
            }
            Text(language.text(forecast.label)).font(.title3.weight(.semibold))
            Label("\(forecast.humidity.formatted())% humidity", systemImage: "humidity")
                .font(.subheadline)
        }
        .foregroundStyle(.white)
        .padding(22)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background {
            ZStack(alignment: .topTrailing) {
                LinearGradient(colors: [Theme.forest, Color(red: 0.18, green: 0.31, blue: 0.36)],
                               startPoint: .bottomLeading, endPoint: .topTrailing)
                ForEach(0..<3) { index in
                    Circle().strokeBorder(.white.opacity(0.10))
                        .frame(width: 120 + CGFloat(index) * 34, height: 120 + CGFloat(index) * 34)
                        .offset(x: 28, y: -37)
                }
            }
        }
        .clipShape(RoundedRectangle(cornerRadius: 28))
    }

    private func dayTitle(_ offset: Int) -> String {
        if offset == 0 { return language.text("Today") }
        if offset == 1 { return language.text("Tomorrow") }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "Asia/Kolkata") ?? .current
        let formatter = DateFormatter()
        formatter.timeZone = calendar.timeZone
        formatter.locale = language.locale
        formatter.setLocalizedDateFormatFromTemplate("EEEE")
        return formatter.string(from: calendar.date(byAdding: .day, value: offset, to: .now) ?? .now)
    }

    private func temperature(_ value: Double?) -> String {
        value.map { "\($0.formatted(.number.precision(.fractionLength(0...1))))°" } ?? "—"
    }

    private func reload() async {
        let queried = location
        forecast = nil
        message = nil
        do {
            let result = try await store.api.weather(for: store.farm)
            try Task.checkCancellation()
            guard location == queried else { return }
            withAnimation(reduceMotion ? nil : .easeInOut(duration: 0.28)) {
                forecast = result
            }
        } catch {
            guard !Task.isCancelled, location == queried else { return }
            message = error.localizedDescription
        }
    }
}

private struct WeatherLocationScreen: View {
    @Environment(AppStore.self) private var store
    var body: some View {
        @Bindable var store = store
        Form {
            Section {
                LocationPicker(farm: $store.farm)
            } footer: {
                Text("This also sets the district for your next field estimate.")
            }
        }
        .navigationTitle("Forecast location")
    }
}

struct HistoryScreen: View {
    @Environment(\.appLanguage) private var language
    @Environment(AppStore.self) private var store
    @State private var savedOnly = false
    @State private var toolFilter: FarmTool?
    @State private var search = ""

    private var filtered: [ResultRecord] {
        let records = savedOnly ? store.records.filter(\.saved) : Array(store.records.prefix(30))
        return records.filter { record in
            guard toolFilter == nil || record.tool == toolFilter else { return false }
            let terms = [record.crop, record.location, record.tool.title, language.name(record.crop),
                         language.text(record.tool.title), language.name(record.farm?.district ?? record.location)]
            return search.isEmpty || terms.contains { $0.localizedStandardContains(search) }
        }
    }

    var body: some View {
        List {
            Picker("Show results", selection: $savedOnly) {
                Text("Recent").tag(false)
                Text("Saved").tag(true)
            }
            .pickerStyle(.segmented)
            Picker("Tool", selection: $toolFilter) {
                Text("All tools").tag(FarmTool?.none)
                ForEach(FarmTool.allCases) { tool in
                    Label(language.text(tool.title), systemImage: tool.icon).tag(Optional(tool))
                }
            }
            if filtered.isEmpty {
                ContentUnavailableView(
                    search.isEmpty && toolFilter == nil ? (savedOnly ? "No saved results" : "No estimates yet") : "No matching results",
                    systemImage: savedOnly ? "bookmark" : "clock",
                    description: Text(search.isEmpty && !savedOnly ? "Run a farm tool to add an estimate here." : "")
                )
                .listRowBackground(Color.clear)
            }
            ForEach(filtered) { record in
                NavigationLink {
                    ResultScreen(id: record.id)
                } label: {
                    HStack(alignment: .top, spacing: 12) {
                        Image(systemName: record.tool.icon).foregroundStyle(Theme.accent)
                            .frame(width: 24).accessibilityHidden(true)
                        VStack(alignment: .leading, spacing: 4) {
                            Text(language.name(record.crop)).font(.headline)
                            Text(language.text(record.tool.title)).font(.subheadline)
                            Text(record.location).font(.footnote).foregroundStyle(.secondary)
                            Text(record.date, format: .dateTime.day().month().year())
                                .font(.footnote).foregroundStyle(.secondary)
                        }
                        Spacer()
                        if record.saved { Image(systemName: "bookmark.fill").accessibilityLabel("Saved") }
                    }
                    .padding(.vertical, 6)
                }
                .listRowBackground(Theme.panel)
                .swipeActions(allowsFullSwipe: false) {
                    Button {
                        store.toggleSaved(record.id)
                    } label: {
                        Label(language.text(record.saved ? "Unsave" : "Save"), systemImage: "bookmark")
                    }
                    .tint(Theme.accent)
                }
            }
        }
        .scrollContentBackground(.hidden)
        .background(Theme.canvas.ignoresSafeArea())
        .navigationTitle("History")
        .searchable(text: $search, prompt: "Crop, district or tool")
    }
}

struct ProfileScreen: View {
    @Environment(\.appLanguage) private var language
    @Environment(AppStore.self) private var store
    @State private var auth: AuthMode?
    @State private var message: String?
    @State private var signingOut = false

    var body: some View {
        Screen {
            FieldPhotoCard(asset: "FieldShoots", height: 220) {
                Label("\(language.name(store.farm.district)), \(language.name(store.farm.state))", systemImage: "mappin")
                    .font(.subheadline.weight(.semibold)).foregroundStyle(Theme.gold)
                Text(store.displayName.isEmpty ? language.text("Your farm profile") : store.displayName)
                    .font(.system(.largeTitle, design: .serif, weight: .semibold))
                    .accessibilityAddTraits(.isHeader)
            }
            Card {
                Text("Field settings").font(.headline)
                LabeledContent("Growing season", value: language.name(store.farm.season))
                LabeledContent("Cultivated area", value: "\(store.farm.areaHa.formatted()) ha")
                NavigationLink {
                    EditFarmScreen()
                } label: {
                    Label("Edit profile", systemImage: "pencil")
                }
            }
            Card {
                Text("Account").font(.headline)
                if let message = message ?? store.accountMessage { Notice(message: message) }
                if let account = store.account {
                    Text(account.email).foregroundStyle(.secondary).textSelection(.enabled)
                    Button("Sign out") {
                        Task { await signOut() }
                    }
                    .disabled(signingOut)
                } else {
                    Button("Sign in") { auth = .login }.buttonStyle(.borderedProminent)
                    Button("Create an account") { auth = .signup }
                }
                Text("Field settings and result history are stored on this device.")
                    .font(.footnote).foregroundStyle(.secondary)
            }
            Card {
                HStack {
                    Label("Language", systemImage: "globe.asia.australia").font(.headline)
                    Spacer(minLength: 8)
                    LanguageMenu()
                }
            }
            Card {
                NavigationLink {
                    ServerScreen()
                } label: {
                    Label("Server connection", systemImage: "network")
                }
                if store.address.isEmpty {
                    Text("Enter your AgriOptima server address to use the tools.")
                        .font(.subheadline).foregroundStyle(.secondary)
                }
            }
        }
        .navigationTitle("Profile")
        .sheet(item: $auth) { mode in NavigationStack { AuthScreen(mode: mode) } }
    }

    private func signOut() async {
        signingOut = true
        message = nil
        defer { signingOut = false }
        do { try await store.signOut() }
        catch { message = error.localizedDescription }
    }
}

private struct EditFarmScreen: View {
    @Environment(\.appLanguage) private var language
    @Environment(AppStore.self) private var store

    var body: some View {
        @Bindable var store = store
        Form {
            Section("Profile") {
                TextField("Display name", text: $store.displayName)
                    .textContentType(.name)
            }
            Section("Field") {
                LocationPicker(farm: $store.farm)
                Picker("Growing season", selection: $store.farm.season) {
                    ForEach(["Kharif", "Rabi", "Whole Year"], id: \.self) { Text(language.name($0)).tag($0) }
                }
                TextField("Area (hectares)", value: $store.farm.areaHa, format: .number)
                    .keyboardType(.decimalPad)
            }
        }
        .navigationTitle("Edit profile")
    }
}

private enum AuthMode: String, Identifiable {
    case login, signup
    var id: Self { self }
    var label: String { self == .login ? "Sign in" : "Create an account" }
}

private struct AuthScreen: View {
    @Environment(\.appLanguage) private var language
    @Environment(AppStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    let mode: AuthMode
    @State private var email = ""
    @State private var password = ""
    @State private var message: String?
    @State private var busy = false

    var body: some View {
        Screen {
            FieldPhotoCard(asset: "FieldShoots", height: 208) {
                Image(systemName: "leaf.fill").font(.title2).foregroundStyle(Theme.gold)
                    .accessibilityHidden(true)
                Text(language.text(mode.label)).font(.system(.largeTitle, design: .serif, weight: .semibold))
                    .accessibilityAddTraits(.isHeader)
            }
            Card {
                TextField("Email address", text: $email)
                    .keyboardType(.emailAddress)
                    .textContentType(.username)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                Divider()
                SecureField("Password", text: $password)
                    .textContentType(mode == .signup ? .newPassword : .password)
                if mode == .signup {
                    Text("Use at least 8 characters.").font(.footnote).foregroundStyle(.secondary)
                }
                if let message { Notice(message: message) }
                Button {
                    Task { await submit() }
                } label: {
                    if busy { ProgressView() }
                    else { Text(language.text(mode.label)).frame(maxWidth: .infinity) }
                }
                .buttonStyle(.borderedProminent)
                .disabled(busy || email.isEmpty || (mode == .signup ? password.count < 8 : password.isEmpty))
            }
        }
        .toolbar {
            ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() }.disabled(busy) }
        }
        .interactiveDismissDisabled(busy)
    }

    private func submit() async {
        busy = true
        message = nil
        defer { busy = false }
        do {
            try await store.authenticate(email: email, password: password, signUp: mode == .signup)
            password = ""
            dismiss()
        } catch { message = error.localizedDescription }
    }
}

private struct ServerScreen: View {
    @Environment(AppStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @State private var address = ""
    @State private var message: String?

    var body: some View {
        Form {
            Section {
                TextField("https://your-agrioptima-site.com", text: $address)
                    .keyboardType(.URL)
                    .textContentType(.URL)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                if let message { Notice(message: message) }
                Button("Save server") {
                    do {
                        try store.updateAddress(address)
                        dismiss()
                    } catch { message = error.localizedDescription }
                }
                .disabled(address.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            } header: {
                Text("AgriOptima server address")
            } footer: {
                Text("Use your deployed site’s HTTPS address. The server must expose AgriOptima’s API.")
            }
        }
        .navigationTitle("Server connection")
        .onAppear { address = store.address }
    }
}
