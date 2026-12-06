import SwiftUI

private func decimal(_ value: Double) -> String {
    value.formatted(.number.precision(.fractionLength(0...2)))
}

struct FieldToolScreen: View {
    @Environment(\.appLanguage) private var language
    @Environment(AppStore.self) private var store
    let tool: FarmTool
    @State private var busy = false
    @State private var message: String?
    @State private var resultID: UUID?
    @State private var step = 0
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @FocusState private var field: String?

    var body: some View {
        @Bindable var store = store
        Form {
            Section {
                ToolHeading(tool: tool)
            }
            .listRowInsets(EdgeInsets())
            .listRowBackground(Color.clear)
            Section {
                ProgressView(value: Double(step + 1), total: 3)
                    .accessibilityLabel("Step \(step + 1) of 3")
                Picker("Step", selection: $step) {
                    Text("Field").tag(0)
                    Text("Soil").tag(1)
                    Text("Climate").tag(2)
                }
                .pickerStyle(.segmented)
                .accessibilityLabel("Form step")
            }
            if step == 0 {
                Section {
                    LocationPicker(farm: $store.farm)
                    Picker("Season", selection: $store.farm.season) {
                        ForEach(["Kharif", "Rabi", "Whole Year"], id: \.self) { Text(language.name($0)).tag($0) }
                    }
                    input("Area (ha)", value: $store.farm.areaHa)
                } header: {
                    Text("Location and growing season")
                } footer: {
                    if store.farm.season == "Whole Year" {
                        Text("Whole Year is a historical reporting category. Choose Kharif or Rabi for a planting plan.")
                    }
                }
            }
            if step == 1 {
                Section {
                    input("Nitrogen (N)", value: $store.farm.N)
                    input("Phosphorus (P)", value: $store.farm.P)
                    input("Potassium (K)", value: $store.farm.K)
                    input("Soil pH", value: $store.farm.ph)
                } header: {
                    Text("Soil measurements")
                } footer: {
                    Text("Enter N, P and K on the model dataset’s scale. Check the units on your soil report.")
                }
            }
            if step == 2 {
                Section {
                    input("Temperature (°C)", value: $store.farm.temperature, keyboard: .numbersAndPunctuation)
                    input("Humidity (%)", value: $store.farm.humidity)
                    input("Rainfall (mm)", value: $store.farm.rainfall)
                } header: {
                    Text("Growing-season climate")
                } footer: {
                    Text("Enter total rainfall for the growing season and typical seasonal temperature and humidity.")
                }
            }
            Section {
                if let message { Notice(message: message) }
                if step < 2 {
                    Button {
                        field = nil
                        withAnimation(reduceMotion ? nil : .easeInOut(duration: 0.22)) { step += 1 }
                    } label: {
                        Label("Continue", systemImage: "arrow.right")
                    }
                } else {
                    Button {
                        field = nil
                        Task { await run() }
                    } label: {
                        if busy { ProgressView("Running estimate…") }
                        else { Label(language.text(tool == .yield ? "Estimate yield" : "Find suitable crops"), systemImage: tool.icon) }
                    }
                    .disabled(busy)
                }
            } footer: {
                Text("Field details are saved on this device.")
            }
        }
        .scrollContentBackground(.hidden)
        .background(Theme.canvas.ignoresSafeArea())
        .toolbar(.visible, for: .navigationBar)
        .navigationTitle(language.text(tool.title))
        .navigationBarTitleDisplayMode(.inline)
        .navigationDestination(item: $resultID) { id in ResultScreen(id: id) }
        .sensoryFeedback(.selection, trigger: step)
    }

    private func input(_ label: String, value: Binding<Double>, keyboard: UIKeyboardType = .decimalPad) -> some View {
        HStack(spacing: 12) {
            Text(language.text(label)).accessibilityHidden(true)
            Spacer(minLength: 8)
            MeasurementField(label: label, value: value, keyboard: keyboard, focus: $field)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private func run() async {
        let farm = store.farm
        let workspace = store.workspace
        if let problem = farm.validation {
            message = problem
            return
        }
        message = nil
        busy = true
        defer { busy = false }
        do {
            let plan = try await store.api.plan(for: farm)
            guard workspace == store.workspace else { return }
            let selected = plan.selectedPlan
            let estimate = tool == .suitability
                ? "Recommended crop for this field and growing season."
                : "\(decimal(selected.predictedYieldTonnesPerHa)) t/ha · \(decimal(selected.grossProductionTonnes)) tonnes total"
            let record = ResultRecord(tool: tool, crop: selected.crop,
                location: "\(farm.district), \(farm.state) · \(farm.season)", summary: estimate,
                farm: farm, crops: [selected] + plan.alternativePlans)
            store.record(record, for: workspace)
            resultID = record.id
        } catch { message = error.localizedDescription }
    }
}

private struct MeasurementField: View {
    @Environment(\.appLanguage) private var language
    @State private var showVoice = false
    let label: String
    @Binding var value: Double
    let keyboard: UIKeyboardType
    let focus: FocusState<String?>.Binding

    var body: some View {
        HStack(spacing: 9) {
            TextField(language.text(label), value: $value, format: .number.grouping(.never))
                .keyboardType(keyboard)
                .focused(focus, equals: label)
                .multilineTextAlignment(.trailing)
                .monospacedDigit()
                .frame(idealWidth: 68)
                .accessibilityLabel(language.text(label))
            Button {
                focus.wrappedValue = nil
                showVoice = true
            } label: {
                Image(systemName: "mic.fill").font(.subheadline.weight(.semibold))
                    .foregroundStyle(Theme.accent)
                    .frame(width: 44, height: 44)
                    .background(Theme.accent.opacity(0.10), in: Circle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(language.text("Voice entry"))
            .accessibilityHint(language.text(label))
            .accessibilityIdentifier("voice-\(label)")
        }
        .sheet(isPresented: $showVoice) {
            MeasurementVoiceEntry(field: label, value: $value)
        }
    }
}

struct CommodityScreen: View {
    @Environment(\.appLanguage) private var language
    @Environment(AppStore.self) private var store
    let tool: FarmTool
    @State private var options: [String: [String]] = [:]
    @State private var crop = ""
    @State private var state = ""
    @State private var busy = false
    @State private var loading = true
    @State private var message: String?
    @State private var resultID: UUID?

    var body: some View {
        Form {
            Section {
                ToolHeading(tool: tool)
            }
            .listRowInsets(EdgeInsets())
            .listRowBackground(Color.clear)
            Section {
                if let message { Notice(message: message) }
                if loading {
                    ProgressView("Loading available crops…")
                } else if options.isEmpty {
                    Button("Reload crops") { Task { await loadOptions() } }
                } else {
                    NavigationLink {
                        CropPicker(crops: options.keys.sorted(), selected: $crop)
                    } label: {
                        LabeledContent("Crop", value: language.name(crop))
                    }
                    Picker("State", selection: $state) {
                        ForEach(options[crop] ?? [], id: \.self) { Text(language.name($0)).tag($0) }
                    }
                }
            }
            if !options.isEmpty && !loading {
                Section {
                    Button {
                        Task { await predict() }
                    } label: {
                        if busy { ProgressView("Running estimate…") }
                        else { Label(language.text(tool == .market ? "Forecast mandi price" : "Estimate harvest loss"), systemImage: tool.icon) }
                    }
                    .disabled(busy || state.isEmpty)
                }
            }
        }
        .scrollContentBackground(.hidden)
        .background(Theme.canvas.ignoresSafeArea())
        .toolbar(.visible, for: .navigationBar)
        .navigationTitle(language.text(tool.title))
        .navigationBarTitleDisplayMode(.inline)
        .navigationDestination(item: $resultID) { ResultScreen(id: $0) }
        .task(id: store.workspace) { await loadOptions() }
        .onChange(of: crop) { selectState() }
    }

    private func loadOptions() async {
        loading = true
        message = nil
        options = [:]
        let workspace = store.workspace
        defer { if !Task.isCancelled { loading = false } }
        do {
            let values: [String: [String]]
            if tool == .market {
                values = try await store.api.get("market-options")
            } else {
                let result: LossOptions = try await store.api.get("loss-options")
                let states = result.states.filter { Farm.districts[$0] != nil }.sorted()
                values = Dictionary(result.crops.map { ($0, states) }, uniquingKeysWith: { first, _ in first })
            }
            try Task.checkCancellation()
            guard workspace == store.workspace else { return }
            options = values.filter { !$0.value.isEmpty }
            crop = options.keys.first(where: { $0 == "Wheat" }) ?? options.keys.sorted().first ?? ""
            selectState()
        } catch {
            guard !Task.isCancelled else { return }
            message = error.localizedDescription
        }
    }

    private func selectState() {
        let states = options[crop] ?? []
        if !states.contains(state) {
            state = states.contains(store.farm.state) ? store.farm.state : states.first ?? ""
        }
    }

    private func predict() async {
        let workspace = store.workspace
        let selection = Commodity(crop: crop, state: state)
        busy = true
        message = nil
        defer { busy = false }
        do {
            let record: ResultRecord
            if tool == .market {
                let price: Price = try await store.api.post("market-forecast", selection)
                record = ResultRecord(tool: tool, crop: selection.crop, location: selection.state,
                    summary: "₹\(decimal(price.predictedPrice)) per quintal · \(price.forecastMonth)", price: price, source: price.source)
            } else {
                let loss: Loss = try await store.api.post("loss-analysis", selection)
                record = ResultRecord(tool: tool, crop: selection.crop, location: selection.state,
                    summary: "\(decimal(loss.lossPercentage))% estimated loss", loss: loss.lossPercentage, source: loss.source)
            }
            guard workspace == store.workspace else { return }
            store.record(record, for: workspace)
            resultID = record.id
        } catch { message = error.localizedDescription }
    }
}

private struct CropPicker: View {
    @Environment(\.appLanguage) private var language
    @Environment(\.dismiss) private var dismiss
    let crops: [String]
    @Binding var selected: String
    @State private var query = ""

    var body: some View {
        List(crops.filter { query.isEmpty || ($0.localizedStandardContains(query) || language.name($0).localizedStandardContains(query)) }, id: \.self) { crop in
            Button {
                selected = crop
                dismiss()
            } label: {
                HStack {
                    Text(language.name(crop)).foregroundStyle(.primary)
                    Spacer()
                    if crop == selected { Image(systemName: "checkmark").accessibilityLabel("Selected") }
                }
            }
        }
        .searchable(text: $query, prompt: "Search crops")
        .navigationTitle("Choose a crop")
        .navigationBarTitleDisplayMode(.inline)
    }
}

struct ResultScreen: View {
    @Environment(\.appLanguage) private var language
    @Environment(AppStore.self) private var store
    let id: UUID
    @State private var preview: ResultRecord?

    var body: some View {
        Group {
            if let result = store.records.first(where: { $0.id == id }) {
                Screen {
                    resultBanner(result)
                    ViewThatFits(in: .horizontal) {
                        HStack(spacing: 10) { reportButton(result); saveButton(result) }
                        VStack(spacing: 10) { reportButton(result); saveButton(result) }
                    }
                    if let loss = result.loss { LossBreakdown(loss: loss) }

                    if let first = result.crops.first {
                        Card {
                            if result.tool == .suitability {
                                LabeledContent("Estimated yield", value: "\(decimal(first.predictedYieldTonnesPerHa)) t/ha")
                            } else {
                                LabeledContent("Yield per hectare", value: "\(decimal(first.predictedYieldTonnesPerHa)) t/ha")
                                LabeledContent("Total harvest", value: "\(decimal(first.grossProductionTonnes)) tonnes")
                            }
                            if result.crops.count > 1 {
                                DisclosureGroup("Compare other crops") {
                                    ForEach(result.crops.dropFirst()) { crop in
                                        LabeledContent(language.name(crop.crop), value: "\(decimal(crop.predictedYieldTonnesPerHa)) t/ha")
                                            .padding(.top, 8)
                                    }
                                }
                            }
                        }
                    }
                    if result.tool == .suitability, let farm = result.farm {
                        RainfallComparison(farm: farm, originalCrop: result.crop)
                    }
                    if let source = result.source {
                        Text(source).font(.footnote).foregroundStyle(.secondary)
                    }

                }
            } else {
                ContentUnavailableView("Result unavailable", systemImage: "doc.text")
            }
        }
        .sheet(item: $preview) { ReportScreen(record: $0) }
        .navigationTitle("Result")
        .navigationBarTitleDisplayMode(.inline)
    }
    private func resultBanner(_ result: ResultRecord) -> some View {
        let key = CropPhotoCredit.key(for: result.crop)
        let credit = CropPhotoCredit.all[key]
        return VStack(alignment: .trailing, spacing: 6) {
            FieldPhotoCard(asset: credit != nil ? "Crop-\(key)" : "Fields", height: 224) {
                VStack(alignment: .leading, spacing: 8) {
                    Label(language.text(result.tool.title), systemImage: result.tool.icon)
                        .font(.subheadline.weight(.semibold)).foregroundStyle(Theme.gold)
                    Text(language.name(result.crop)).font(.system(.largeTitle, design: .serif, weight: .bold))
                        .accessibilityAddTraits(.isHeader)
                    Text(localizedLocation(result)).font(.subheadline)
                    resultSummary(result).font(.headline)
                }
            }
            if let credit {
                Link("Photo by \(credit.artist) · \(credit.license)", destination: credit.source)
                    .font(.caption2)
            }
        }
    }

    private func localizedLocation(_ result: ResultRecord) -> String {
        if let farm = result.farm {
            return "\(language.name(farm.district)), \(language.name(farm.state)) · \(language.name(farm.season))"
        }
        return language.name(result.location)
    }

    @ViewBuilder
    private func resultSummary(_ result: ResultRecord) -> some View {
        if let price = result.price {
            Text("₹\(decimal(price.predictedPrice)) per quintal · \(price.forecastMonth)")
        } else if let loss = result.loss {
            Text("\(decimal(loss))% estimated loss")
        } else if result.tool == .yield, let crop = result.crops.first {
            Text("\(decimal(crop.predictedYieldTonnesPerHa)) t/ha · \(decimal(crop.grossProductionTonnes)) tonnes total")
        } else {
            Text(language.text(result.summary))
        }
    }

    private func reportButton(_ result: ResultRecord) -> some View {
        Button { preview = result } label: {
            Label("Preview report", systemImage: "doc.text")
                .font(.subheadline.weight(.semibold))
                .frame(maxWidth: .infinity, minHeight: 30)
        }
        .buttonStyle(.borderedProminent)
    }

    private func saveButton(_ result: ResultRecord) -> some View {
        Button { store.toggleSaved(id) } label: {
            Label(language.text(result.saved ? "Saved" : "Save result"), systemImage: result.saved ? "bookmark.fill" : "bookmark")
                .font(.subheadline.weight(.semibold))
                .frame(maxWidth: .infinity, minHeight: 30)
        }
        .buttonStyle(.bordered)
        .accessibilityHint(result.saved ? "Removes this result from saved estimates" : "")
        .sensoryFeedback(.selection, trigger: result.saved)
    }

}

private struct LossBreakdown: View {
    let loss: Double

    var body: some View {
        let clamped = min(100, max(0, loss))
        Card {
            Text("For every 100 kg harvested").font(.headline)
            GeometryReader { geometry in
                HStack(spacing: 0) {
                    Rectangle().fill(Theme.accent)
                    Rectangle().fill(Color.orange).frame(width: geometry.size.width * clamped / 100)
                }
            }
            .frame(height: 14)
            .clipShape(Capsule())
            .accessibilityHidden(true)
            LabeledContent("Estimated usable harvest", value: "\(decimal(100 - clamped)) kg")
            LabeledContent("Estimated loss", value: "\(decimal(clamped)) kg")
        }
    }
}

private struct RainfallComparison: View {
    @Environment(AppStore.self) private var store
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.appLanguage) private var language
    let farm: Farm
    let originalCrop: String
    @State private var rainfall: Double?
    @State private var comparison: (rainfall: Double, crop: String)?
    @State private var busy = false
    @State private var message: String?

    private var rainfallValue: Double { rainfall ?? farm.rainfall }

    var body: some View {
        Card {
            DisclosureGroup("Rainfall what-if") {
                VStack(alignment: .leading, spacing: 12) {
                    Text("Change the growing season’s rainfall and rerun the crop model.")
                        .font(.subheadline).foregroundStyle(.secondary)
                    RainfallScene(amount: rainfallValue, baseline: farm.rainfall)
                    HStack {
                        Text("Scenario rainfall").font(.subheadline)
                        Spacer()
                        Text("\(decimal(rainfallValue)) mm")
                            .font(.title3.weight(.semibold).monospacedDigit())
                            .contentTransition(.numericText())
                    }
                    Slider(value: Binding(get: { rainfallValue }, set: { rainfall = $0 }),
                           in: 0...2000, step: 1)
                        .accessibilityLabel("Seasonal rainfall")
                        .accessibilityValue("\(decimal(rainfallValue)) millimeters")
                    ViewThatFits(in: .horizontal) {
                        HStack { rainfallPresets }
                        VStack(alignment: .leading) { rainfallPresets }
                    }
                    Button {
                        Task { await run() }
                    } label: {
                        if busy { ProgressView("Comparing…") }
                        else { Label("Compare rainfall", systemImage: "arrow.left.arrow.right") }
                    }
                    .buttonStyle(.bordered)
                    .disabled(busy || rainfallValue == farm.rainfall)
                    if let message { Notice(message: message) }
                    if let comparison {
                        ViewThatFits(in: .horizontal) {
                            HStack(alignment: .top, spacing: 8) {
                                outcome("Original", crop: originalCrop, mm: farm.rainfall)
                                outcome("What-if", crop: comparison.crop, mm: comparison.rainfall)
                            }
                            VStack(spacing: 8) {
                                outcome("Original", crop: originalCrop, mm: farm.rainfall)
                                outcome("What-if", crop: comparison.crop, mm: comparison.rainfall)
                            }
                        }
                    }
                }
                .padding(.top, 12)
            }
        }
    }

    @ViewBuilder
    private var rainfallPresets: some View {
        preset("Drier", factor: 0.75)
        preset("Original", factor: 1)
        preset("Wetter", factor: 1.25)
    }

    private func preset(_ title: String, factor: Double) -> some View {
        Button {
            let amount = farm.rainfall == 0 && factor > 1 ? 50 : farm.rainfall * factor
            withAnimation(reduceMotion ? nil : .easeOut(duration: 0.25)) {
                rainfall = factor == 1 ? farm.rainfall : min(2000, amount.rounded())
            }
        } label: {
            Text(language.text(title)).font(.caption.weight(.semibold)).padding(.vertical, 6)
        }
        .buttonStyle(.bordered)
    }

    private func outcome(_ label: String, crop: String, mm: Double) -> some View {
        VStack(alignment: .leading, spacing: 5) {
            Text(language.text(label)).font(.subheadline).foregroundStyle(.secondary)
            Text(language.name(crop)).font(.headline)
            Text("\(decimal(mm)) mm").font(.subheadline.monospacedDigit())
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(10)
        .background(Theme.accent.opacity(0.1), in: RoundedRectangle(cornerRadius: 12))
        .accessibilityElement(children: .combine)
    }

    private func run() async {
        let workspace = store.workspace
        var scenario = farm
        scenario.rainfall = rainfallValue
        busy = true
        message = nil
        comparison = nil
        defer { busy = false }
        do {
            let plan = try await store.api.plan(for: scenario)
            guard workspace == store.workspace else { return }
            withAnimation(reduceMotion ? nil : .easeInOut(duration: 0.26)) {
                comparison = (scenario.rainfall, plan.selectedPlan.crop)
            }
        } catch { message = error.localizedDescription }
    }
}
