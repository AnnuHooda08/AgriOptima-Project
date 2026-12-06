import Foundation
#if DEBUG
import Security
#endif

struct Farm: Codable, Hashable {
    var state = "Haryana"
    var district = "Ambala"
    var season = "Kharif"
    var areaHa = 2.0
    var N = 90.0
    var P = 42.0
    var K = 43.0
    var ph = 6.5
    var temperature = 25.0
    var humidity = 80.0
    var rainfall = 200.0


    var validation: String? {
        guard areaHa > 0, areaHa <= 1000 else { return "Area must be greater than 0 and at most 1,000 hectares." }
        let measurements: [(String, Double, ClosedRange<Double>)] = [
            ("Nitrogen", N, 0...300),
            ("Phosphorus", P, 0...300), ("Potassium", K, 0...300),
            ("Soil pH", ph, 0...14), ("Temperature", temperature, -10...60),
            ("Humidity", humidity, 0...100), ("Seasonal rainfall", rainfall, 0...2000)
        ]
        guard let (name, _, range) = measurements.first(where: { !$0.2.contains($0.1) }) else { return nil }
        return "\(name) must be between \(range.lowerBound) and \(range.upperBound)."
    }

    static let districts: [String: [String]] = {
        guard let url = Bundle.main.url(forResource: "Districts", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let districts = try? JSONDecoder().decode([String: [String]].self, from: data)
        else { return ["Haryana": ["Ambala"], "Punjab": ["Amritsar"]] }
        return districts
    }()
}

enum FarmTool: String, CaseIterable, Identifiable, Codable {
    case suitability, yield, market, loss
    var id: Self { self }

    var title: String {
        switch self {
        case .suitability: "Crop suitability"
        case .yield: "Crop yield"
        case .market: "Mandi prices"
        case .loss: "Post-harvest loss"
        }
    }

    var subtitle: String {
        switch self {
        case .suitability: "Find crops suited to your soil and season."
        case .yield: "Estimate yield per hectare and total harvest."
        case .market: "Get a price forecast for your crop and state."
        case .loss: "Estimate the share of your harvest you could lose."
        }
    }

    var icon: String {
        switch self {
        case .suitability: "leaf.fill"
        case .yield: "chart.bar.xaxis"
        case .market: "indianrupeesign.circle.fill"
        case .loss: "shippingbox.fill"
        }
    }
}

struct CropPlan: Codable, Identifiable {
    let crop: String
    let suitabilityRank: Int
    let predictedYieldTonnesPerHa: Double
    let grossProductionTonnes: Double
    var id: Int { suitabilityRank }
}

struct Plan: Codable {
    let primaryCrop: String
    let selectedPlan: CropPlan
    let alternativePlans: [CropPlan]
}

struct Commodity: Codable {
    var crop: String
    var state: String
}

struct LossOptions: Decodable {
    let crops: [String]
    let states: [String]
}

struct Price: Codable {
    let predictedPrice: Double
    let forecastMonth: String
    let source: String?
}

struct Loss: Codable {
    let lossPercentage: Double
    let source: String
}

struct Forecast: Decodable {
    struct Day: Decodable {
        let high: Double?
        let low: Double?
        let rainChance: Double?
        let rainMm: Double?
    }

    let temperature: Double
    let humidity: Double
    let condition: Int
    let forecast: [Day]

    var label: String {
        switch condition {
        case 0: "Clear"
        case 1...3: "Cloudy"
        case 45, 48: "Fog"
        case 51...67, 80...82: "Rain"
        case 71...77, 85, 86: "Snow"
        case 95...99: "Thunderstorms"
        default: "Current conditions"
        }
    }

    var icon: String {
        switch condition {
        case 0: "sun.max"
        case 1...3: "cloud.sun"
        case 45, 48: "cloud.fog"
        case 51...67, 80...82: "cloud.rain"
        case 71...77, 85, 86: "cloud.snow"
        case 95...99: "cloud.bolt.rain"
        default: "cloud"
        }
    }
}

struct Account: Decodable {
    let id: String
    let email: String
}

struct ResultRecord: Codable, Identifiable {
    var id = UUID()
    var date = Date()
    let tool: FarmTool
    let crop: String
    let location: String
    let summary: String
    var farm: Farm? = nil
    var crops: [CropPlan] = []
    var price: Price? = nil
    var loss: Double? = nil
    var source: String? = nil
    var saved = false
}

struct CropPhotoCredit: Decodable {
    let artist: String
    let license: String
    let source: URL
    let licenseUrl: URL?

    static let all: [String: CropPhotoCredit] = {
        guard let url = Bundle.main.url(forResource: "CropPhotos", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let credits = try? JSONDecoder().decode([String: CropPhotoCredit].self, from: data)
        else { return [:] }
        return credits
    }()

    private static let aliases = [
        "arhar/tur": "pigeonpeas", "cotton(lint)": "cotton", "gram": "chickpea",
        "groundnut": "groundnuts", "masoor": "lentil", "moong(green gram)": "mungbean",
        "moth": "mothbeans", "peas & beans (pulses)": "peas", "soyabean": "soyabeans",
        "urad": "blackgram"
    ]

    static func key(for crop: String) -> String {
        let label = crop.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        return aliases[label] ?? label
    }
}

enum APIError: LocalizedError {
    case invalidAddress
    case response(Int, String)
    case invalidResponse

    var errorDescription: String? {
        switch self {
        case .invalidAddress: "Set the AgriOptima server in Profile → Server connection."
        case .response(_, let message): message
        case .invalidResponse: "AgriOptima returned a response the app could not read."
        }
    }
}

private final class ServerSessionDelegate: NSObject, URLSessionTaskDelegate, Sendable {
    #if DEBUG
    private let usbOrigin = Bundle.main.object(forInfoDictionaryKey: "AgriOptimaServerURL") as? String
    private let usbCA = Bundle.main.object(forInfoDictionaryKey: "AgriOptimaUSBRootCA") as? String

    func urlSession(
        _ session: URLSession, didReceive challenge: URLAuthenticationChallenge
    ) async -> (URLSession.AuthChallengeDisposition, URLCredential?) {
        let space = challenge.protectionSpace
        guard space.authenticationMethod == NSURLAuthenticationMethodServerTrust,
              let usbOrigin, let origin = URL(string: usbOrigin),
              space.host == origin.host, space.port == origin.port
        else { return (.performDefaultHandling, nil) }

        guard let usbCA, let certificateData = Data(base64Encoded: usbCA),
              let certificate = SecCertificateCreateWithData(nil, certificateData as CFData),
              let trust = space.serverTrust,
              SecTrustSetAnchorCertificates(trust, [certificate] as CFArray) == errSecSuccess,
              SecTrustSetAnchorCertificatesOnly(trust, true) == errSecSuccess,
              SecTrustEvaluateWithError(trust, nil)
        else { return (.cancelAuthenticationChallenge, nil) }
        return (.useCredential, URLCredential(trust: trust))
    }
    #endif

    func urlSession(
        _ session: URLSession, task: URLSessionTask,
        willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest
    ) async -> URLRequest? {
        guard let previous = task.originalRequest?.url, let next = request.url,
              previous.host == next.host, previous.scheme == next.scheme, previous.port == next.port
        else { return nil }
        return request
    }
}

struct API {
    private struct Problem: Decodable { let detail: String }
    private enum PlanKey: String, CodingKey { case area = "area_ha" }

    let base: URL
    private static let session: URLSession = {
        let configuration = URLSessionConfiguration.default
        configuration.timeoutIntervalForRequest = 25
        configuration.timeoutIntervalForResource = 65
        return URLSession(configuration: configuration, delegate: ServerSessionDelegate(), delegateQueue: nil)
    }()

    init(address: String) throws {
        guard var parts = URLComponents(string: address.trimmingCharacters(in: .whitespacesAndNewlines)),
              let host = parts.host, !host.isEmpty, parts.user == nil, parts.password == nil,
              parts.query == nil, parts.fragment == nil
        else { throw APIError.invalidAddress }
        let scheme = parts.scheme?.lowercased()
        #if DEBUG
        let allowed = scheme == "https" || (scheme == "http" && ["127.0.0.1", "localhost"].contains(host.lowercased()))
        #else
        let allowed = scheme == "https"
        #endif
        guard allowed, parts.path.isEmpty || parts.path == "/" else { throw APIError.invalidAddress }
        parts.path = ""
        guard let url = parts.url else { throw APIError.invalidAddress }
        base = url
    }

    func get<Response: Decodable>(_ path: String, query: [URLQueryItem] = []) async throws -> Response {
        try await send(path: path, query: query, body: nil)
    }

    func post<Body: Encodable, Response: Decodable>(_ path: String, _ body: Body) async throws -> Response {
        let encoder = JSONEncoder()
        encoder.keyEncodingStrategy = .convertToSnakeCase
        return try await send(path: path, query: [], body: encoder.encode(body))
    }

    func plan(for farm: Farm) async throws -> Plan {
        let encoder = JSONEncoder()
        encoder.keyEncodingStrategy = .custom { path in
            // FarmProfile requires uppercase N, P and K. The generic
            // snake-case strategy lowercases them and the API uses defaults.
            guard let key = path.last, key.stringValue != "areaHa" else { return PlanKey.area }
            return key
        }
        return try await send(path: "plan", query: [], body: encoder.encode(farm))
    }

    func transcribe(_ audio: Data, language: String) async throws -> String {
        struct Transcript: Decodable { let transcript: String }
        let result: Transcript = try await send(path: "voice/transcribe",
            query: [URLQueryItem(name: "language", value: language)],
            body: audio, contentType: "audio/wav", timeout: 60)
        return result.transcript
    }

    func weather(for farm: Farm) async throws -> Forecast {
        try await get("weather", query: [
            URLQueryItem(name: "state", value: farm.state),
            URLQueryItem(name: "district", value: farm.district)
        ])
    }

    private func send<Response: Decodable>(path: String, query: [URLQueryItem], body: Data?,
                                           contentType: String = "application/json",
                                           timeout: TimeInterval = 25) async throws -> Response {
        guard var parts = URLComponents(url: base, resolvingAgainstBaseURL: false) else { throw APIError.invalidAddress }
        parts.path = "/api/" + path
        parts.queryItems = query.isEmpty ? nil : query
        guard let url = parts.url else { throw APIError.invalidAddress }
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: timeout)
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let body {
            request.httpMethod = "POST"
            request.setValue(contentType, forHTTPHeaderField: "Content-Type")
            request.httpBody = body
        }
        let (data, response) = try await Self.session.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw APIError.invalidResponse }
        guard 200..<300 ~= http.statusCode else {
            let detail = (try? JSONDecoder().decode(Problem.self, from: data))?.detail
            throw APIError.response(http.statusCode, detail ?? "The request could not be completed (\(http.statusCode)).")
        }
        let decoder = JSONDecoder()
        decoder.keyDecodingStrategy = .convertFromSnakeCase
        do { return try decoder.decode(Response.self, from: data) }
        catch { throw APIError.invalidResponse }
    }
}
