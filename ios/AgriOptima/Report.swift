import PDFKit
import SwiftUI

struct ReportTranslations: Decodable {
    let messages: [String: String]
    let names: [String: String]

    static let all: [String: ReportTranslations] = {
        guard let url = Bundle.main.url(forResource: "ReportTranslations", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let values = try? JSONDecoder().decode([String: ReportTranslations].self, from: data)
        else { return [:] }
        return values
    }()
}

struct ReportScreen: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.appLanguage) private var appLanguage
    let record: ResultRecord
    @State private var language = AppLanguage.en
    @State private var file: URL?
    @State private var message: String?
    @State private var directory: URL?

    var body: some View {
        NavigationStack {
            VStack(spacing: 12) {
                Picker("Report language", selection: $language) {
                    ForEach(AppLanguage.allCases) { Text($0.title).tag($0) }
                }
                .pickerStyle(.segmented)
                .padding(.horizontal)
                if let file {
                    PDFPreview(file: file)
                        .accessibilityLabel("PDF report in \(language.title)")
                }
                if let message {
                    Notice(message: message).padding(.horizontal)
                    Spacer()
                }
            }
            .navigationTitle("Preview report")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Done") { dismiss() } }
                ToolbarItem(placement: .primaryAction) {
                    if let file {
                        ShareLink(item: file) {
                            Label("Share PDF", systemImage: "square.and.arrow.up")
                        }
                    }
                }
            }
            .onAppear { language = appLanguage }
            .task(id: language) { generate() }
            .onDisappear {
                if let directory { try? FileManager.default.removeItem(at: directory) }
                file = nil
                directory = nil
            }
        }
    }

    private func generate() {
        message = nil
        file = nil
        do {
            let directory = directory ?? FileManager.default.temporaryDirectory
                .appendingPathComponent(UUID().uuidString, isDirectory: true)
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            self.directory = directory
            let file = directory.appendingPathComponent("AgriOptima-report-\(language.rawValue).pdf")
            try FarmReport(record: record, language: language).pdf().write(to: file, options: .atomic)
            self.file = file
        } catch {
            message = "The PDF could not be prepared."
        }
    }
}

private struct PDFPreview: UIViewRepresentable {
    let file: URL

    func makeUIView(context: Context) -> PDFView {
        let view = PDFView()
        view.autoScales = true
        view.displayMode = .singlePageContinuous
        return view
    }

    func updateUIView(_ view: PDFView, context: Context) {
        if view.document?.documentURL != file { view.document = PDFDocument(url: file) }
    }
}

private struct FarmReport {
    let record: ResultRecord
    let language: AppLanguage

    private func label(_ key: String) -> String {
        ReportTranslations.all[language.rawValue]?.messages[key] ?? key
    }

    private func name(_ value: String) -> String {
        ReportTranslations.all[language.rawValue]?.names[value.lowercased()] ?? value
    }

    private func number(_ value: Double) -> String {
        value.formatted(.number.precision(.fractionLength(0...2)))
    }

    func pdf() -> Data {
        let bounds = CGRect(x: 0, y: 0, width: 595, height: 842)
        let margin: CGFloat = 42
        let width = bounds.width - margin * 2
        let ink = UIColor(red: 0.11, green: 0.22, blue: 0.16, alpha: 1)
        let renderer = UIGraphicsPDFRenderer(bounds: bounds)

        return renderer.pdfData { context in
            var y = margin

            func line(_ value: String, size: CGFloat = 12, weight: UIFont.Weight = .regular, spacing: CGFloat = 7) {
                let style = NSMutableParagraphStyle()
                style.lineBreakMode = .byWordWrapping
                let attributes: [NSAttributedString.Key: Any] = [
                    .font: UIFont.systemFont(ofSize: size, weight: weight),
                    .foregroundColor: ink, .paragraphStyle: style
                ]
                let text = NSAttributedString(string: value, attributes: attributes)
                let options: NSStringDrawingOptions = [.usesLineFragmentOrigin, .usesFontLeading]
                let measured = text.boundingRect(with: CGSize(width: width, height: .greatestFiniteMagnitude),
                                                   options: options, context: nil)
                let height = ceil(measured.height) + 3
                if y + height > bounds.height - margin {
                    context.beginPage()
                    y = margin
                }
                text.draw(with: CGRect(x: margin, y: y, width: width, height: height), options: options, context: nil)
                y += height + spacing
            }

            func measurement(_ key: String, _ value: String) { line("\(label(key)) · \(value)") }

            context.beginPage()
            line(label("AgriOptima report"), size: 24, weight: .bold, spacing: 13)
            line(label(record.tool.title), size: 16, weight: .semibold)
            measurement("Crop", name(record.crop))
            if let farm = record.farm {
                measurement("District", name(farm.district))
                measurement("State", name(farm.state))
                measurement("Growing season", name(farm.season))
            } else {
                measurement("State", name(record.location))
            }
            line(record.date.formatted(.dateTime.day().month(.wide).year().locale(Locale(identifier: language.rawValue))),
                 spacing: 15)
            if let crop = record.crops.first {
                measurement("Estimated yield", "\(number(crop.predictedYieldTonnesPerHa)) t/ha")
                measurement("Total harvest", "\(number(crop.grossProductionTonnes)) t")
            }
            if let price = record.price {
                measurement("Price forecast", "₹\(number(price.predictedPrice)) / 100 kg")
                measurement("Forecast month", price.forecastMonth)
            }
            if let loss = record.loss {
                measurement("Estimated loss", "\(number(loss))%")
                measurement("Estimated usable harvest", "\(number(100 - loss)) kg / 100 kg")
            }
            if let farm = record.farm {
                y += 8
                line(label("Field details"), size: 14, weight: .semibold)
                measurement("Cultivated area", "\(number(farm.areaHa)) ha")
                measurement("Nitrogen", number(farm.N))
                measurement("Phosphorus", number(farm.P))
                measurement("Potassium", number(farm.K))
                measurement("Soil pH", number(farm.ph))
                measurement("Temperature", "\(number(farm.temperature)) °C")
                measurement("Humidity", "\(number(farm.humidity))%")
                measurement("Rainfall", "\(number(farm.rainfall)) mm")
            }
            if record.crops.count > 1 {
                y += 8
                line(label("Compare crops for this season"), size: 14, weight: .semibold)
                for crop in record.crops.dropFirst() {
                    line("\(name(crop.crop)) · \(number(crop.predictedYieldTonnesPerHa)) t/ha")
                }
            }
            y += 12
            if let source = record.source { measurement("Source", label(source)) }
            line(label("Model estimate, not a guarantee"), size: 10)
        }
    }
}
