import AVFoundation
import SwiftUI

struct MeasurementVoiceEntry: View {
    @Environment(AppStore.self) private var store
    @Environment(\.appLanguage) private var locale
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let field: String
    @Binding var value: Double
    @State private var language = AppLanguage.hi
    @State private var recorder: AVAudioRecorder?
    @State private var file: URL?
    @State private var recordingLimit: Task<Void, Never>?
    @State private var transcript = ""
    @State private var suggestion = ""
    @State private var message: String?
    @State private var requesting = false
    @State private var transcribing = false
    @State private var visible = false

    var body: some View {
        NavigationStack {
            Screen {
                Card {
                    Label(locale.text(field), systemImage: "waveform")
                        .font(.system(.title2, design: .serif, weight: .semibold))
                        .foregroundStyle(Theme.accent)
                    Text("Say one number, then check the value before using it.")
                    Picker("Speech language", selection: $language) {
                        Text(verbatim: AppLanguage.hi.title).tag(AppLanguage.hi)
                        Text(verbatim: AppLanguage.pa.title).tag(AppLanguage.pa)
                    }
                    .pickerStyle(.segmented)
                    .disabled(recorder != nil || requesting || transcribing)

                    if recorder != nil {
                        Label {
                            Text("Listening…")
                        } icon: {
                            Image(systemName: "waveform.circle.fill")
                                .symbolEffect(.pulse, options: .repeating, isActive: !reduceMotion)
                        }
                        .foregroundStyle(.red)
                        Button("Stop recording", action: stop).buttonStyle(.borderedProminent)
                    } else if file != nil {
                        Text("Recording ready").font(.subheadline).foregroundStyle(.secondary)
                        Button {
                            Task { await transcribe() }
                        } label: {
                            if transcribing { ProgressView("Transcribing…") }
                            else { Label("Transcribe", systemImage: "waveform.badge.magnifyingglass") }
                        }
                        .buttonStyle(.borderedProminent)
                        .disabled(transcribing || !transcript.isEmpty)
                        Button("Record again") { Task { await start() } }
                            .disabled(requesting || transcribing)
                    } else {
                        Button {
                            Task { await start() }
                        } label: { Label("Start recording", systemImage: "mic.fill") }
                            .buttonStyle(.borderedProminent)
                            .disabled(requesting)
                    }
                    Text("Choose Hindi or Punjabi. When you tap Transcribe, the recording is sent to your AgriOptima server.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
                if let message { Notice(message: locale.text(message)) }
                if !transcript.isEmpty {
                    Card {
                        Text("Heard").font(.subheadline.weight(.semibold))
                        Text(transcript).textSelection(.enabled)
                        if VoiceNumber.parse(suggestion) == nil {
                            Text("Enter the number you heard.").font(.footnote)
                        }
                        TextField("Measurement", text: $suggestion)
                            .keyboardType(.numbersAndPunctuation)
                            .textFieldStyle(.roundedBorder)
                        Button("Use value") {
                            guard let number = VoiceNumber.parse(suggestion) else { return }
                            value = number
                            dismiss()
                        }
                        .buttonStyle(.borderedProminent)
                        .disabled(VoiceNumber.parse(suggestion) == nil)
                    }
                }
            }
            .navigationTitle("Voice entry")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
            }
        }
        .onAppear {
            visible = true
            if locale == .pa { language = .pa }
        }
        .onDisappear {
            visible = false
            clearRecording()
        }
        .onChange(of: scenePhase) {
            if scenePhase == .background { stop() }
        }
    }

    @MainActor
    private func start() async {
        requesting = true
        defer { requesting = false }
        message = nil
        guard await AVAudioApplication.requestRecordPermission() else {
            message = "Microphone access is needed. You can allow it in Settings or type the value."
            return
        }
        guard visible else { return }
        clearRecording()
        transcript = ""
        suggestion = ""
        let recording = FileManager.default.temporaryDirectory
            .appendingPathComponent(UUID().uuidString).appendingPathExtension("wav")
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(.record, mode: .measurement)
            try session.setActive(true)
            let settings: [String: Any] = [
                AVFormatIDKey: kAudioFormatLinearPCM,
                AVSampleRateKey: 16_000,
                AVNumberOfChannelsKey: 1,
                AVLinearPCMBitDepthKey: 16,
                AVLinearPCMIsFloatKey: false,
                AVLinearPCMIsBigEndianKey: false
            ]
            let next = try AVAudioRecorder(url: recording, settings: settings)
            guard next.record(forDuration: 11) else { throw CocoaError(.fileWriteUnknown) }
            file = recording
            recorder = next
            recordingLimit = Task {
                try? await Task.sleep(for: .seconds(11))
                if !Task.isCancelled { stop() }
            }
        } catch {
            try? session.setActive(false, options: .notifyOthersOnDeactivation)
            try? FileManager.default.removeItem(at: recording)
            message = "The recorder could not start."
        }
    }

    private func stop() {
        recordingLimit?.cancel()
        recordingLimit = nil
        guard let recorder else { return }
        recorder.stop()
        self.recorder = nil
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    private func clearRecording() {
        stop()
        if let file { try? FileManager.default.removeItem(at: file) }
        file = nil
    }

    private func transcribe() async {
        guard let file else { return }
        transcribing = true
        message = nil
        defer { transcribing = false }
        do {
            let audio = try Data(contentsOf: file)
            let spoken = try await store.api.transcribe(audio, language: language.rawValue)
            transcript = spoken
            suggestion = VoiceNumber.parse(spoken).map { String($0) } ?? ""
            clearRecording()
        } catch {
            message = error.localizedDescription
        }
    }
}

enum VoiceNumber {
    static func parse(_ original: String) -> Double? {
        let normalized = String(original.lowercased().map {
            $0.wholeNumberValue.flatMap { (0...9).contains($0) ? Character(String($0)) : nil } ?? $0
        })
        let text = normalized.trimmingCharacters(in: .whitespacesAndNewlines)
        if let direct = Double(text), direct.isFinite { return direct }
        let words = text.components(separatedBy: .whitespacesAndNewlines.union(.punctuationCharacters))
            .filter { !$0.isEmpty }
        let decimalWords = ["दशमलव", "तशम्लब", "ਦਸ਼ਮਲਵ", "ਦਸ਼ਮਲਵ", "ਪੁਆਇੰਟ", "पॉइंट", "point"]
        if let point = words.firstIndex(where: { decimalWords.contains($0) }),
           let integer = cardinal(Array(words[..<point])) {
            let digits = words[(point + 1)...].compactMap { values[$0] ?? Int($0) }
            guard !digits.isEmpty, digits.allSatisfy({ (0...9).contains($0) }) else { return nil }
            return Double("\(integer)." + digits.map(String.init).joined())
        }
        let matches = text.matches(of: #/-?\d+(?:[.,]\d+)?/#)
        if matches.count == 1 {
            guard let number = Double(matches[0].0.replacingOccurrences(of: ",", with: ".")), number.isFinite else {
                return nil
            }
            return words.contains(where: negativeWords.contains) ? -abs(number) : number
        }
        guard matches.isEmpty else { return nil }
        return cardinal(words).map(Double.init)
    }

    private static let negativeWords: Set<String> = ["ऋण", "माइनस", "ਮਾਈਨਸ", "minus"]

    private static func cardinal(_ words: [String]) -> Int? {
        var total = 0
        var current: Int?
        var seen = false
        for word in words {
            guard total < 100_000 else { return nil }
            if ["सौ", "ਸੌ", "hundred"].contains(word) {
                total += (current ?? 1) * 100
                seen = true
                current = nil
            } else if ["हज़ार", "हजार", "ਹਜ਼ਾਰ", "ਹਜ਼ਾਰ", "thousand"].contains(word) {
                total = (total + (current ?? 1)) * 1000
                seen = true
                current = nil
            } else if let number = values[word] ?? Int(word), (0...999).contains(number) {
                guard current == nil else { return nil }
                seen = true
                current = number
            }
        }
        guard seen else { return nil }
        return (total + (current ?? 0)) * (words.contains(where: negativeWords.contains) ? -1 : 1)
    }

    private static let values: [String: Int] = {
        let hindi = "शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस"
        let punjabi = "ਸਿਫ਼ਰ ਇੱਕ ਦੋ ਤਿੰਨ ਚਾਰ ਪੰਜ ਛੇ ਸੱਤ ਅੱਠ ਨੌਂ ਦਸ ਗਿਆਰਾਂ ਬਾਰਾਂ ਤੇਰਾਂ ਚੌਦਾਂ ਪੰਦਰਾਂ ਸੋਲਾਂ ਸਤਾਰਾਂ ਅਠਾਰਾਂ ਉੱਨੀ ਵੀਹ ਇੱਕੀ ਬਾਈ ਤੇਈ ਚੌਵੀ ਪੱਚੀ ਛੱਬੀ ਸਤਾਈ ਅਠਾਈ ਉਣੱਤੀ"
        var result = [
            "पांच": 5, "पाच": 5, "छः": 6, "च्छ": 6, "जीरो": 0,
            "ज़ीरो": 0, "ਜ਼ੀਰੋ": 0, "ਇਕ": 1, "ਨੌ": 9,
            "पाचीस": 25, "पाची": 25, "पचीस": 25,
            "बयालीस": 42, "तैंतालीस": 43, "ਬਤਾਲੀ": 42, "ਤਰਤਾਲੀ": 43
        ]
        for words in [hindi, punjabi, "zero one two three four five six seven eight nine ten"] {
            for (number, word) in words.split(separator: " ").enumerated() {
                result[String(word)] = number
            }
        }
        for words in ["तीस चालीस पचास साठ सत्तर अस्सी नब्बे",
                      "ਤੀਹ ਚਾਲੀ ਪੰਜਾਹ ਸੱਠ ਸੱਤਰ ਅੱਸੀ ਨੱਬੇ"] {
            for (offset, word) in words.split(separator: " ").enumerated() {
                result[String(word)] = (offset + 3) * 10
            }
        }
        return result
    }()
}
