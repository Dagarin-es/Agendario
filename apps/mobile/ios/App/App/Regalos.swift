import Foundation
import UserNotifications

/*
 * Notificaciones de las 9:00 (las mismas que en Android, Ajustes › Avisos y tareas):
 *  - «Regalos por comprar»: a 30, 15 y 7 días de una fecha que sigue sin regalo.
 *  - «Semana del cumpleaños»: cada día mientras falte el regalo, con «No avisar más» (solo ese cumpleaños).
 *  - «Felicitar»: el mismo día, con botones para escribir, llamar o mandar un correo. Nunca se envía nada solo.
 * En iOS se dejan programadas de antemano; en cada vuelta se quitan las que ya no hacen falta.
 */

/// Una fecha de /api/upcoming
struct FechaServidor: Decodable {
    let contactId: String, contactName: String, label: String, kind: String, key: String, date: String
    let hasPhoto: Bool
    let turning: Int?
    let openGiftIdeas: Int
    let gift: String?
    let felicitar: Bool?

    var base: String { "\(contactId)|\(key)|\(date)" }
    var esCumple: Bool { kind == "birthday" }
    /// Lleva regalo y aún no lo tiene (las marcadas «No regalar» llegan sin estado)
    var sinRegalo: Bool { gift == "none" || gift == "ideas" }
}

struct ConfigRegalos: Codable {
    var regalos = true
    var plazos = [30, 15, 7]
    var semana = true
    var felicitar = true

    static var actual: ConfigRegalos {
        Almacen.ajustes.data(forKey: "avisosRegalos").flatMap { try? JSONDecoder().decode(ConfigRegalos.self, from: $0) } ?? ConfigRegalos()
    }
    var algo: Bool { (regalos && !plazos.isEmpty) || semana || felicitar }
}

private struct ContactoServidor: Decodable {
    struct Dato: Decodable { let id: String?, value: String }
    struct Preferencias: Decodable { let callPhoneId: String?, messagePhoneId: String?, emailId: String?, messagingApp: String? }
    let phones: [Dato]
    let emails: [Dato]
    let prefs: Preferencias?
}

private struct PreferenciasServidor: Decodable { let countryCode: String?, messagingApp: String? }

@MainActor
enum Regalos {
    static let hiloRegalo = "regalos", hiloFelicitar = "felicitar"

    // MARK: Botones

    private static let botones: [(letra: String, id: String, titulo: String, icono: String)] = [
        ("w", "escribir", "Escribir", "message"), ("l", "llamar", "Llamar", "phone"), ("c", "correo", "Correo", "envelope"),
    ]

    /// Una categoría por cada combinación: solo salen los botones de lo que tiene el contacto (como mucho dos, y «Más tarde»)
    static var categorias: [UNNotificationCategory] {
        let tarde = UNNotificationAction(identifier: "tarde", title: "Más tarde", options: [], icon: .init(systemImageName: "clock.arrow.circlepath"))
        let callar = UNNotificationAction(identifier: "callar", title: "No avisar más", options: [], icon: .init(systemImageName: "bell.slash"))
        return ["", "w", "l", "c", "wl", "wc", "lc"].map { letras in
            let acciones = botones.filter { letras.contains($0.letra) }.map { UNNotificationAction(identifier: $0.id, title: $0.titulo, options: [.foreground], icon: .init(systemImageName: $0.icono)) }
            return UNNotificationCategory(identifier: "felicitar-\(letras)", actions: acciones + [tarde], intentIdentifiers: [])
        } + [
            UNNotificationCategory(identifier: "regalo", actions: [], intentIdentifiers: []),
            UNNotificationCategory(identifier: "regalo-semana", actions: [callar], intentIdentifiers: []),
        ]
    }

    // MARK: Qué notificaciones tocan

    static func items(_ fechas: [FechaServidor], con sesion: Sesion) async -> [Item] {
        let cfg = ConfigRegalos.actual
        let ahora = Date()
        let bases = Set(fechas.map(\.base))
        let callados = (Almacen.ajustes.stringArray(forKey: "regalosCallados") ?? []).filter { bases.contains($0) }
        Almacen.ajustes.set(callados, forKey: "regalosCallados")
        let aplazados = (Almacen.ajustes.dictionary(forKey: "felicitarAplazados") as? [String: Double] ?? [:]).filter { $0.value > ahora.timeIntervalSince1970 - 86_400 }
        Almacen.ajustes.set(aplazados, forKey: "felicitarAplazados")

        var out: [Item] = []
        for f in fechas {
            if f.sinRegalo {
                var suyos: [Item] = []
                if cfg.regalos { suyos += cfg.plazos.compactMap { regalo(f, faltan: $0, semana: false) } }
                if cfg.semana, f.esCumple, !callados.contains(f.base) { suyos += (0...6).compactMap { regalo(f, faltan: $0, semana: true) } }
                // De los que ya han sonado solo se queda a la vista el último
                let pasados = suyos.filter { $0.cuando <= ahora }.sorted { $0.cuando < $1.cuando }
                out += suyos.filter { $0.cuando > ahora } + pasados.suffix(1)
            }
        }
        if cfg.felicitar {
            for f in fechas.filter({ $0.felicitar == true }).sorted(by: { $0.date < $1.date }).prefix(20) {
                let id = "felicitar|\(f.base)"
                guard let nueve = lasNueve(f.date, antes: 0) else { continue }
                let como = await datos(f.contactId, con: sesion)
                let titulo = f.esCumple ? "🎂 Hoy es el cumpleaños de \(f.contactName)" : "🎉 Hoy: \(f.label) de \(f.contactName)"
                let cuerpo = (f.esCumple && (f.turning ?? 0) > 0 ? "Cumple \(f.turning!) años. " : "") + "¿Quieres felicitar\(f.esCumple ? "le" : "los")?"
                let letras = String(botones.filter { como[$0.id] != nil }.prefix(2).map(\.letra).joined())
                out.append(Item(id: id, cuando: aplazados[id].map { Date(timeIntervalSince1970: $0) } ?? nueve, titulo: titulo, cuerpo: cuerpo, categoria: "felicitar-\(letras)", hilo: hiloFelicitar,
                                contacto: f.contactId, datos: como.merging(["id": id, "path": "/contacts/\(f.contactId)"]) { $1 }))
            }
        }
        return out
    }

    private static func regalo(_ f: FechaServidor, faltan d: Int, semana: Bool) -> Item? {
        guard let cuando = lasNueve(f.date, antes: d) else { return nil }
        let que = f.esCumple ? "Cumpleaños" : f.label.isEmpty ? "Fecha señalada" : f.label
        let dia = d == 0 ? "hoy" : d == 1 ? "mañana" : "en \(d) días"
        let ideas = f.openGiftIdeas > 0 ? "tienes \(f.openGiftIdeas) \(f.openGiftIdeas == 1 ? "idea" : "ideas")" : "sin ideas"
        return Item(id: "regalo|\(f.base)|\(semana ? "s" : "p")\(d)", cuando: cuando, titulo: "\(f.esCumple ? "🎂" : "🎁") \(f.contactName)", cuerpo: "\(que) \(dia) y aún sin regalo (\(ideas))",
                    categoria: semana ? "regalo-semana" : "regalo", hilo: hiloRegalo, contacto: f.contactId, datos: ["id": f.base, "path": "/contacts/\(f.contactId)"])
    }

    /// Las 9:00 de aquí, unos días antes de una fecha AAAA-MM-DD
    private static func lasNueve(_ fecha: String, antes dias: Int) -> Date? {
        let p = fecha.split(separator: "-").compactMap { Int($0) }
        guard p.count == 3 else { return nil }
        return Calendar(identifier: .gregorian).date(from: DateComponents(year: p[0], month: p[1], day: p[2] - dias, hour: 9))
    }

    // MARK: Cómo felicitar

    private static var conocidos: [String: (cuando: Date, datos: [String: String])] = [:]
    private static var generales: (cuando: Date, prefs: PreferenciasServidor)?
    static func olvidar() { conocidos = [:]; generales = nil }

    /// El enlace de cada botón, con el teléfono, el correo y la app elegidos para ese contacto. Se recuerda una hora.
    private static func datos(_ contacto: String, con sesion: Sesion) async -> [String: String] {
        if let c = conocidos[contacto], c.cuando.timeIntervalSinceNow > -3600 { return c.datos }
        if (generales?.cuando.timeIntervalSinceNow ?? -.infinity) < -3600, let data = try? await Red.pedir("/prefs", con: sesion), let p = try? JSONDecoder().decode(PreferenciasServidor.self, from: data) { generales = (Date(), p) }
        guard let data = try? await Red.pedir("/contacts/\(contacto)", con: sesion), let c = try? JSONDecoder().decode(ContactoServidor.self, from: data) else { return conocidos[contacto]?.datos ?? [:] }
        let limpio = { (s: String) in s.filter { $0.isASCII && ($0.isNumber || $0 == "+") } }
        let llamar = c.phones.first { $0.id != nil && $0.id == c.prefs?.callPhoneId } ?? c.phones.first
        let escribir = c.phones.first { $0.id != nil && $0.id == c.prefs?.messagePhoneId } ?? llamar
        let correo = c.emails.first { $0.id != nil && $0.id == c.prefs?.emailId } ?? c.emails.first
        var d: [String: String] = [:]
        if let n = llamar.map({ limpio($0.value) }), !n.isEmpty { d["llamar"] = "tel:\(n)" }
        if let e = correo?.value.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed), !e.isEmpty { d["correo"] = "mailto:\(e)" }
        if let n = escribir.map({ limpio($0.value) }), !n.isEmpty {
            let entero = n.hasPrefix("+") ? n : n.hasPrefix("00") ? "+" + n.dropFirst(2) : "+\(generales?.prefs.countryCode ?? "34")\(n)"
            let cifras = entero.filter(\.isNumber)
            switch c.prefs?.messagingApp ?? generales?.prefs.messagingApp ?? "whatsapp" {
            case "sms": d["escribir"] = "sms:\(entero)"
            case "telegram": d["escribir"] = "tg://resolve?phone=\(cifras)"
            case "signal": d["escribir"] = "https://signal.me/#p/+\(cifras)"
            default: d["escribir"] = "https://wa.me/\(cifras)"
            }
        }
        conocidos[contacto] = (Date(), d)
        return d
    }

    // MARK: «Más tarde» y «No avisar más»

    /// Dentro de 3 horas, pero sin pasar de las 23:00
    static func aplazar(_ id: String) -> Date {
        let ahora = Date()
        let tope = Calendar.current.date(bySettingHour: 23, minute: 0, second: 0, of: ahora) ?? ahora
        let cuando = max(min(ahora.addingTimeInterval(3 * 3600), tope), ahora.addingTimeInterval(15 * 60))
        var d = Almacen.ajustes.dictionary(forKey: "felicitarAplazados") ?? [:]
        d[id] = cuando.timeIntervalSince1970
        Almacen.ajustes.set(d, forKey: "felicitarAplazados")
        return cuando
    }

    static func callar(_ base: String) {
        Almacen.ajustes.set((Almacen.ajustes.stringArray(forKey: "regalosCallados") ?? []) + [base], forKey: "regalosCallados")
    }
}
