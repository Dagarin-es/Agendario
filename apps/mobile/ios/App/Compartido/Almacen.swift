import Foundation
import ImageIO
import Security
import UniformTypeIdentifiers

/*
 * Lo que comparten la app, los widgets y «Compartir»: la sesión, los datos guardados y las fotos.
 * Todo vive en el grupo de la app, que solo pueden leer estas tres piezas.
 */

enum Almacen {
    static let grupo = "group.es.dagarin.agendario"
    static let ajustes = UserDefaults(suiteName: grupo) ?? .standard

    static let carpeta: URL = {
        let fm = FileManager.default
        let base = fm.containerURL(forSecurityApplicationGroupIdentifier: grupo) ?? fm.urls(for: .cachesDirectory, in: .userDomainMask)[0]
        let dir = base.appendingPathComponent("agendario", isDirectory: true)
        try? fm.createDirectory(at: dir.appendingPathComponent("fotos"), withIntermediateDirectories: true)
        return dir
    }()

    // MARK: Datos de los widgets

    private static let ficheroWidgets = carpeta.appendingPathComponent("widgets.json")

    static func widgets() -> DatosWidgets? {
        (try? Data(contentsOf: ficheroWidgets)).flatMap { try? JSONDecoder().decode(DatosWidgets.self, from: $0) }
    }

    /// Minutos desde la última vez que se trajeron del servidor
    static func edadWidgets() -> Double {
        let fecha = (try? FileManager.default.attributesOfItem(atPath: ficheroWidgets.path))?[.modificationDate] as? Date
        return fecha.map { -$0.timeIntervalSinceNow / 60 } ?? .infinity
    }

    /// Guarda lo que ha mandado el servidor. Si un calendario no respondió, se conservan los eventos anteriores.
    /// Devuelve si ha cambiado algo de lo que se ve.
    @discardableResult
    static func guardarWidgets(_ data: Data) -> Bool {
        guard var nuevo = try? JSONDecoder().decode(DatosWidgets.self, from: data) else { return false }
        let viejo = widgets()
        if nuevo.calendar?.ok != true, let antes = viejo?.calendar { nuevo.calendar = antes }
        if let out = try? JSONEncoder().encode(nuevo) { try? out.write(to: ficheroWidgets, options: escritura) }
        return nuevo != viejo
    }

    /// Los widgets se actualizan también con el aparato bloqueado: se puede leer desde el primer desbloqueo
    static let escritura: Data.WritingOptions = [.atomic, .completeFileProtectionUntilFirstUserAuthentication]

    /// Al salir de la cuenta o cambiar de servidor no queda nada
    static func vaciar() {
        try? FileManager.default.removeItem(at: ficheroWidgets)
        let fotos = carpeta.appendingPathComponent("fotos")
        for f in (try? FileManager.default.contentsOfDirectory(at: fotos, includingPropertiesForKeys: nil)) ?? [] { try? FileManager.default.removeItem(at: f) }
    }
}

// MARK: - Sesión

struct Sesion: Equatable {
    let servidor: String
    let token: String

    /// La clave de la sesión va en el llavero; el resto, en los ajustes del grupo
    private static var consulta: [String: Any] {
        [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "agendario.sesion", kSecAttrAccessGroup as String: Almacen.grupo]
    }

    static func actual() -> Sesion? {
        guard let servidor = Almacen.ajustes.string(forKey: "servidor"), !servidor.isEmpty else { return nil }
        var q = consulta
        q[kSecReturnData as String] = true
        var out: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let data = out as? Data, let token = String(data: data, encoding: .utf8) else { return nil }
        return Sesion(servidor: servidor, token: token)
    }

    @discardableResult
    static func guardar(_ s: Sesion?) -> Bool {
        SecItemDelete(consulta as CFDictionary)
        guard let s else { Almacen.ajustes.removeObject(forKey: "servidor"); return true }
        var q = consulta
        q[kSecValueData as String] = Data(s.token.utf8)
        q[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        Almacen.ajustes.set(s.servidor, forKey: "servidor")
        return SecItemAdd(q as CFDictionary, nil) == errSecSuccess
    }
}

// MARK: - Servidor

enum Red {
    enum Fallo: Error { case sinSesion, estado(Int) }

    private static let sesion: URLSession = {
        let c = URLSessionConfiguration.ephemeral
        c.timeoutIntervalForRequest = 15
        c.timeoutIntervalForResource = 40
        return URLSession(configuration: c)
    }()

    /// Nunca manda el permiso del espacio privado: lo privado no llega a avisos ni a widgets
    static func pedir(_ ruta: String, metodo: String = "GET", cuerpo: [String: Any]? = nil, con s: Sesion? = nil) async throws -> Data {
        guard let s = s ?? Sesion.actual(), let url = URL(string: s.servidor + "/api" + ruta) else { throw Fallo.sinSesion }
        var r = URLRequest(url: url)
        r.httpMethod = metodo
        r.setValue("Bearer \(s.token)", forHTTPHeaderField: "Authorization")
        r.setValue("app", forHTTPHeaderField: "X-Agendario-Client")
        if let cuerpo {
            r.httpBody = try JSONSerialization.data(withJSONObject: cuerpo)
            r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }
        let (data, res) = try await sesion.data(for: r)
        let estado = (res as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(estado) else { throw Fallo.estado(estado) }
        return data
    }
}

// MARK: - Fotos

/// Fotos reducidas de contactos («c») y efemérides («e»), para avisos y widgets sin conexión.
enum Fotos {
    private static let dir = Almacen.carpeta.appendingPathComponent("fotos")

    private static func fichero(_ tipo: String, _ id: String) -> URL { dir.appendingPathComponent("\(tipo)-\(id.filter { $0.isLetter || $0.isNumber || $0 == "-" }).jpg") }

    /// Dirección de la foto guardada, o nil si no hay (un fichero vacío quiere decir «no tiene foto»)
    static func guardada(_ tipo: String, _ id: String) -> URL? {
        guard !id.isEmpty else { return nil }
        let f = fichero(tipo, id)
        let bytes = (try? FileManager.default.attributesOfItem(atPath: f.path))?[.size] as? Int ?? 0
        return bytes > 0 ? f : nil
    }

    private static func reciente(_ f: URL) -> Bool {
        let fecha = (try? FileManager.default.attributesOfItem(atPath: f.path))?[.modificationDate] as? Date
        return fecha.map { -$0.timeIntervalSinceNow < 24 * 3600 } ?? false
    }

    static func reducir(_ origen: CGImageSource, a lado: Int, calidad: Double = 0.82) -> Data? {
        let o: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: lado]
        guard let img = CGImageSourceCreateThumbnailAtIndex(origen, 0, o as CFDictionary) else { return nil }
        let out = NSMutableData()
        guard let dest = CGImageDestinationCreateWithData(out, UTType.jpeg.identifier as CFString, 1, nil) else { return nil }
        CGImageDestinationAddImage(dest, img, [kCGImageDestinationLossyCompressionQuality: calidad] as CFDictionary)
        return CGImageDestinationFinalize(dest) ? out as Data : nil
    }

    /// Trae las que falten o tengan más de un día. Devuelve si ha llegado alguna nueva.
    @discardableResult
    static func traer(contactos: [String], efemerides: [String] = [], con s: Sesion? = nil) async -> Bool {
        let lista = Set(contactos).map { ("c", $0, "/contacts/\($0)/photo?size=full") } + Set(efemerides).map { ("e", $0, "/personal-events/\($0)/photo?size=full") }
        var alguna = false
        for (tipo, id, ruta) in lista where !id.isEmpty {
            let f = fichero(tipo, id)
            if reciente(f) { continue }
            do {
                let data = try await Red.pedir(ruta, con: s)
                guard let src = CGImageSourceCreateWithData(data as CFData, nil), let jpg = reducir(src, a: 480) else { continue }
                try jpg.write(to: f, options: Almacen.escritura)
                alguna = true
            } catch Red.Fallo.estado(404) {
                try? Data().write(to: f, options: Almacen.escritura)
            } catch Red.Fallo.estado { continue } catch { return alguna } // sin conexión
        }
        return alguna
    }

    /// Borra las que ya no salen en ningún sitio
    static func conservar(contactos: Set<String>, efemerides: Set<String>) {
        let quedan = Set(contactos.map { fichero("c", $0).lastPathComponent } + efemerides.map { fichero("e", $0).lastPathComponent })
        for f in (try? FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil)) ?? [] where !quedan.contains(f.lastPathComponent) {
            try? FileManager.default.removeItem(at: f)
        }
    }
}

// MARK: - Datos de los widgets (los de /api/upcoming/widgets)

struct DatosWidgets: Codable, Equatable {
    struct Fecha: Codable, Equatable {
        let contactId: String, name: String, label: String, date: String, emoji: String
        let gift: String?
        let hasPhoto: Bool?
    }
    struct Efemeride: Codable, Equatable {
        let id: String, title: String, emoji: String, date: String
        let years: Int?
        let hasPhoto: Bool?
    }
    struct Favorito: Codable, Equatable { let contactId: String, name: String }
    struct Calendario: Codable, Equatable { let key: String, name: String, color: String }
    struct Evento: Codable, Equatable {
        let cal: String, title: String, start: String, end: String
        let allDay: Bool
        let place: String
        let own: Bool
        let id: String?
    }
    struct Agenda: Codable, Equatable {
        let ok: Bool
        let calendars: [Calendario]
        let events: [Evento]
    }
    var calendar: Agenda?
    let next: [Fecha]
    let efemerides: [Efemeride]?
    let favorites: [Favorito]

    /// Contactos y efemérides de los que hace falta la foto
    var contactosConFoto: [String] { next.filter { $0.hasPhoto == true }.map(\.contactId) + favorites.map(\.contactId) }
    var efemeridesConFoto: [String] { (efemerides ?? []).filter { $0.hasPhoto == true }.map(\.id) }
}

// MARK: - Fechas

enum Fecha {
    private static let iso: ISO8601DateFormatter = { let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]; return f }()
    private static let isoSin: ISO8601DateFormatter = { let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime]; return f }()
    static func leer(_ s: String) -> Date? { iso.date(from: s) ?? isoSin.date(from: s) }
    static func escribir(_ d: Date) -> String { iso.string(from: d) }
}
