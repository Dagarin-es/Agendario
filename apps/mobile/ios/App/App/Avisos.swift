import BackgroundTasks
import UIKit
import UserNotifications
import WidgetKit

/*
 * Notificaciones de avisos y citas (solo iOS). El iPad o el iPhone las programa él mismo: suenan a su hora con la app
 * cerrada y sin conexión. Los datos se piden al servidor al abrir la app, al cambiar algo en ella y de vez en cuando en
 * segundo plano (iOS decide cuándo). En la misma vuelta se actualizan los widgets.
 */

private struct AvisoServidor: Decodable {
    struct Persona: Decodable { let displayName: String }
    let id: String, kind: String, text: String, dueAt: String
    let contactId: String?
    let contact: Persona?
    let others: [Persona]?
    let phoneAlert: Bool?
}

private struct CitaServidor: Decodable {
    let id: String, text: String, dueAt: String, startAt: String, place: String, contactId: String, contactName: String, path: String
    let allDay: Bool
}

private struct CitaConCalendario: Decodable {
    struct Calendario: Decodable { let name: String }
    let id: String
    let calendar: Calendario?
}

/// Una notificación por programar
struct Item {
    let id: String
    let cuando: Date
    let titulo: String
    let cuerpo: String
    let categoria: String
    let hilo: String
    let contacto: String
    let datos: [String: String]
    /// Los avisos cuentan en el globo del icono cuando se pasan de hora; las citas no
    var esAviso: Bool { hilo == "avisos" }
    var esRegalo: Bool { hilo == "regalos" || hilo == "felicitar" }
    var clave: String { "\(id)@\(Int(cuando.timeIntervalSince1970))" }
}

@MainActor
final class Avisos: NSObject {
    static let shared = Avisos()
    static let tarea = "es.dagarin.agendario.refresco"
    /// iOS guarda 64 por app: se programan las más próximas y se reponen en cada vuelta
    private static let limite = 60

    private let centro = UNUserNotificationCenter.current()
    private var enMarcha: Task<Void, Never>?
    private var otraVez = false
    private var espera: Task<Void, Never>?

    // MARK: Ajustes de este dispositivo

    var activos: Bool {
        get { Almacen.ajustes.object(forKey: "avisos") as? Bool ?? true }
        set { Almacen.ajustes.set(newValue, forKey: "avisos") }
    }
    /// No avisar aquí de las citas que ya están en un calendario (avisa él)
    var saltarCalendario: Bool {
        get { Almacen.ajustes.bool(forKey: "avisosSinCalendario") }
        set { Almacen.ajustes.set(newValue, forKey: "avisosSinCalendario") }
    }

    // MARK: Arranque

    func arrancar() {
        centro.delegate = self
        let hecho = UNNotificationAction(identifier: "hecho", title: "Hecho", options: [], icon: .init(systemImageName: "checkmark.circle"))
        let hora = UNNotificationAction(identifier: "hora", title: "Posponer 1 hora", options: [], icon: .init(systemImageName: "clock.arrow.circlepath"))
        let otro = UNNotificationAction(identifier: "otro", title: "Otro día…", options: [.foreground], icon: .init(systemImageName: "calendar"))
        let llegar = UNNotificationAction(identifier: "llegar", title: "Cómo llegar", options: [.foreground], icon: .init(systemImageName: "map"))
        centro.setNotificationCategories(Set([
            UNNotificationCategory(identifier: "aviso", actions: [hecho, hora, otro], intentIdentifiers: []),
            UNNotificationCategory(identifier: "cita", actions: [], intentIdentifiers: []),
            UNNotificationCategory(identifier: "cita-lugar", actions: [llegar], intentIdentifiers: []),
        ] + Regalos.categorias))
        BGTaskScheduler.shared.register(forTaskWithIdentifier: Self.tarea, using: .main) { tarea in
            MainActor.assumeIsolated {
                self.pedirRefresco()
                let vuelta = Task { await self.sincronizar(); tarea.setTaskCompleted(success: !Task.isCancelled) }
                tarea.expirationHandler = { vuelta.cancel() }
            }
        }
    }

    /// Pide a iOS que despierte la app dentro de un rato para traer lo creado en otros aparatos
    func pedirRefresco() {
        let p = BGAppRefreshTaskRequest(identifier: Self.tarea)
        p.earliestBeginDate = Date(timeIntervalSinceNow: 30 * 60)
        try? BGTaskScheduler.shared.submit(p)
    }

    /// La web dice con qué cuenta está. Sin sesión (o con otra) se borra todo lo anterior.
    func configurar(servidor: String, token: String) {
        let nueva = servidor.isEmpty || token.isEmpty ? nil : Sesion(servidor: servidor, token: token)
        if nueva != Sesion.actual() {
            olvidar()
            if !Sesion.guardar(nueva) { NSLog("Agendario: no se ha podido guardar la sesión en el llavero") }
        }
        if nueva != nil { pronto() }
    }

    private func olvidar() {
        Sesion.guardar(nil)
        Almacen.vaciar()
        Regalos.olvidar()
        for k in ["avisosAcciones", "avisosProgramados", "avisosUltima", "regalosCallados", "felicitarAplazados"] { Almacen.ajustes.removeObject(forKey: k) }
        centro.removeAllPendingNotificationRequests()
        centro.removeAllDeliveredNotifications()
        globo(0)
        WidgetCenter.shared.reloadAllTimelines()
    }

    /// Junta varios cambios seguidos en una sola vuelta
    func pronto() {
        espera?.cancel()
        espera = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 1_000_000_000)
            if !Task.isCancelled { await self?.sincronizar() }
        }
    }

    // MARK: Sincronizar

    func sincronizar() async {
        if let enMarcha { otraVez = true; return await enMarcha.value }
        let t = Task {
            repeat { otraVez = false; await vuelta() } while otraVez && !Task.isCancelled
        }
        enMarcha = t
        await withTaskCancellationHandler { await t.value } onCancel: { t.cancel() }
        enMarcha = nil
    }

    private func vuelta() async {
        guard let sesion = Sesion.actual() else { return }
        await enviarPendientes(sesion)
        do {
            async let a = Red.pedir("/reminders", con: sesion)
            async let c = Red.pedir("/appointments/alarms", con: sesion)
            async let f = Red.pedir("/upcoming?days=38", con: sesion)
            let avisos = try JSONDecoder().decode([AvisoServidor].self, from: try await a)
            var citas = try JSONDecoder().decode([CitaServidor].self, from: try await c)
            if saltarCalendario, !citas.isEmpty {
                let todas = try JSONDecoder().decode([CitaConCalendario].self, from: try await Red.pedir("/appointments", con: sesion))
                let enCalendario = Set(todas.filter { $0.calendar != nil }.map { "cita-\($0.id)" })
                citas.removeAll { enCalendario.contains($0.id) }
            }
            let fechas = try JSONDecoder().decode([FechaServidor].self, from: try await f)
            let regalos = ConfigRegalos.actual.algo ? await Regalos.items(fechas, con: sesion) : []
            guard Sesion.actual() == sesion else { return } // se ha salido de la cuenta mientras tanto
            let items = (activos ? avisos.compactMap(Self.item) + citas.compactMap(Self.item) : []) + regalos
            await programar(items)
            let conFoto = Array(items.filter { $0.cuando > Date() }.sorted { $0.cuando < $1.cuando }.map(\.contacto).filter { !$0.isEmpty }.prefix(30))
            if await Fotos.traer(contactos: conFoto, con: sesion), Sesion.actual() == sesion { await programar(items) }
            await widgets(sesion, tambien: Set(conFoto))
        } catch Red.Fallo.estado(401) {
            if Sesion.actual() == sesion { olvidar() } // la sesión se ha cerrado desde otro sitio
        } catch {
            // sin conexión: se queda lo que ya estaba programado
        }
    }

    private func widgets(_ sesion: Sesion, tambien contactos: Set<String>) async {
        guard let data = try? await Red.pedir("/upcoming/widgets", con: sesion), Sesion.actual() == sesion else { return }
        let cambia = Almacen.guardarWidgets(data)
        guard let d = Almacen.widgets() else { return }
        let fotos = await Fotos.traer(contactos: d.contactosConFoto, efemerides: d.efemeridesConFoto, con: sesion)
        guard Sesion.actual() == sesion else { return Almacen.vaciar() }
        Fotos.conservar(contactos: contactos.union(d.contactosConFoto), efemerides: Set(d.efemeridesConFoto))
        if cambia || fotos { WidgetCenter.shared.reloadAllTimelines() }
    }

    // MARK: Textos

    private static let tipos = ["call": ("📞", "Llamar"), "email": ("✉️", "Enviar un correo"), "message": ("💬", "Enviar un mensaje"), "note": ("📝", "Anotar algo")]

    private static func item(_ r: AvisoServidor) -> Item? {
        guard r.phoneAlert != false, let cuando = Fecha.leer(r.dueAt) else { return nil }
        let (icono, tipo) = tipos[r.kind] ?? ("⏰", "Aviso")
        let quien = ([r.contact] + (r.others ?? [])).compactMap { $0?.displayName }.joined(separator: ", ")
        let union = ["call", "email", "message"].contains(r.kind) ? " a " : " · "
        let contacto = r.contactId ?? ""
        return Item(id: r.id, cuando: cuando, titulo: "\(icono) \(tipo)" + (quien.isEmpty ? "" : union + quien), cuerpo: r.text, categoria: "aviso", hilo: "avisos",
                    contacto: contacto, datos: ["id": r.id, "path": contacto.isEmpty ? "/reminders" : "/contacts/\(contacto)"])
    }

    private static func item(_ c: CitaServidor) -> Item? {
        guard let cuando = Fecha.leer(c.dueAt), let empieza = Fecha.leer(c.startAt) else { return nil }
        // «Hoy» y «Mañana» se cuentan desde que suena
        let cal = Calendar.current
        let dias = cal.dateComponents([.day], from: cal.startOfDay(for: cuando), to: cal.startOfDay(for: empieza)).day ?? 0
        let f = DateFormatter()
        f.locale = Locale(identifier: "es_ES")
        f.setLocalizedDateFormatFromTemplate("EEEdMMM")
        let dia = dias == 0 ? "Hoy" : dias == 1 ? "Mañana" : f.string(from: empieza)
        f.setLocalizedDateFormatFromTemplate("jmm")
        let hora = c.allDay ? "todo el día" : f.string(from: empieza)
        let partes = ["\(dia), \(hora)", c.place, c.contactName.isEmpty ? "" : "Con \(c.contactName)"].filter { !$0.isEmpty }
        return Item(id: c.id, cuando: cuando, titulo: "📅 \(c.text)", cuerpo: partes.joined(separator: "\n"), categoria: c.place.isEmpty ? "cita" : "cita-lugar", hilo: "citas",
                    contacto: c.contactId, datos: ["id": c.id, "path": c.path, "lugar": c.place])
    }

    // MARK: Programar

    private func programar(_ items: [Item]) async {
        let ahora = Date()
        let vencidos = items.filter { $0.esAviso && $0.cuando <= ahora }.count
        globo(vencidos)
        // La primera vez que hay algo que avisar, iOS pide permiso (con la app abierta)
        if !items.filter({ $0.cuando > ahora }).isEmpty, await permiso() == .notDetermined, UIApplication.shared.applicationState == .active { await pedirPermiso() }

        // Si no caben todas, los avisos y las citas tienen sitio reservado por delante de los regalos
        let futuros = items.filter { $0.cuando > ahora }.sorted { $0.cuando < $1.cuando }
        let deRegalos = futuros.filter(\.esRegalo)
        let propios = futuros.filter { !$0.esRegalo }.prefix(max(40, Self.limite - deRegalos.count))
        let proximos = (propios + deRegalos.prefix(Self.limite - propios.count)).sorted { $0.cuando < $1.cuando }
        // Lo que tocaba desde la última vuelta y aún no estaba programado (creado en otro aparato) suena ya
        let programados = Set(Almacen.ajustes.stringArray(forKey: "avisosProgramados") ?? [])
        let ultima = Almacen.ajustes.object(forKey: "avisosUltima") as? Date ?? ahora
        let tarde = items.filter { $0.cuando <= ahora && $0.cuando > ultima && !programados.contains($0.clave) }

        let quedan = Set(proximos.map(\.id))
        let sobran = await centro.pendingNotificationRequests().map(\.identifier).filter { !quedan.contains($0) }
        centro.removePendingNotificationRequests(withIdentifiers: sobran)
        // Los avisos ya hechos, borrados o pospuestos en otro sitio desaparecen del Centro de notificaciones
        // (y lo mismo los regalos que ya están comprados y las felicitaciones de otro día)
        let vivos = Set(items.filter { $0.cuando <= ahora }.map(\.id))
        let viejos = await centro.deliveredNotifications().filter { ["avisos", Regalos.hiloRegalo, Regalos.hiloFelicitar].contains($0.request.content.threadIdentifier) && !vivos.contains($0.request.identifier) }
        centro.removeDeliveredNotifications(withIdentifiers: viejos.map(\.request.identifier))

        var globoPrevisto = vencidos
        for x in tarde { try? await centro.add(UNNotificationRequest(identifier: x.id, content: contenido(x, globo: vencidos), trigger: nil)) }
        for x in proximos {
            if x.esAviso { globoPrevisto += 1 }
            var utc = Calendar(identifier: .gregorian)
            utc.timeZone = TimeZone(identifier: "UTC")!
            var partes = utc.dateComponents([.year, .month, .day, .hour, .minute, .second], from: x.cuando)
            partes.timeZone = utc.timeZone
            let cuando = UNCalendarNotificationTrigger(dateMatching: partes, repeats: false)
            try? await centro.add(UNNotificationRequest(identifier: x.id, content: contenido(x, globo: globoPrevisto), trigger: cuando))
        }
        Almacen.ajustes.set((proximos + tarde).map(\.clave) + programados.filter { p in items.contains { $0.clave == p && $0.cuando <= ahora } }, forKey: "avisosProgramados")
        Almacen.ajustes.set(ahora, forKey: "avisosUltima")
    }

    private func contenido(_ x: Item, globo: Int) -> UNNotificationContent {
        let c = UNMutableNotificationContent()
        c.title = x.titulo
        c.body = x.cuerpo
        c.sound = .default
        c.categoryIdentifier = x.categoria
        c.threadIdentifier = x.hilo
        c.userInfo = x.datos
        if x.esAviso { c.badge = NSNumber(value: globo) }
        // iOS se queda con el fichero: se le da una copia
        if let foto = Fotos.guardada("c", x.contacto) {
            let copia = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".jpg")
            if (try? FileManager.default.copyItem(at: foto, to: copia)) != nil, let a = try? UNNotificationAttachment(identifier: "foto", url: copia) { c.attachments = [a] }
        }
        return c
    }

    private func globo(_ n: Int) {
        if #available(iOS 16.0, *) { centro.setBadgeCount(n) } else { UIApplication.shared.applicationIconBadgeNumber = n }
    }

    // MARK: Permiso

    func permiso() async -> UNAuthorizationStatus { await centro.notificationSettings().authorizationStatus }

    @discardableResult
    func pedirPermiso() async -> Bool { (try? await centro.requestAuthorization(options: [.alert, .sound, .badge])) ?? false }

    func pendientes() async -> Int { await centro.pendingNotificationRequests().count }

    // MARK: Botones de la notificación

    /// «Hecho» y «Posponer»: se aplica aquí al momento y se manda al servidor (si no hay conexión, en la siguiente vuelta)
    private func aplicar(_ id: String, cuerpo: [String: Any]) async {
        var cola = Almacen.ajustes.dictionary(forKey: "avisosAcciones") ?? [:]
        cola[id] = cuerpo
        Almacen.ajustes.set(cola, forKey: "avisosAcciones")
        if let s = Sesion.actual() { await enviarPendientes(s) }
        SistemaPlugin.avisar("cambio", [:])
        await sincronizar()
    }

    private func enviarPendientes(_ sesion: Sesion) async {
        for (id, cuerpo) in Almacen.ajustes.dictionary(forKey: "avisosAcciones") ?? [:] {
            guard let cuerpo = cuerpo as? [String: Any] else { continue }
            do {
                _ = try await Red.pedir("/reminders/\(id)", metodo: "PATCH", cuerpo: cuerpo, con: sesion)
            } catch Red.Fallo.estado(let n) where n >= 400 && n < 500 && n != 401 && n != 429 {
                // ya no existe: no se vuelve a intentar
            } catch { continue }
            var cola = Almacen.ajustes.dictionary(forKey: "avisosAcciones") ?? [:]
            cola.removeValue(forKey: id)
            Almacen.ajustes.set(cola, forKey: "avisosAcciones")
        }
    }

    fileprivate func responder(_ accion: String, _ original: UNNotificationContent) async {
        let datos = original.userInfo as? [String: String] ?? [:]
        guard let id = datos["id"] else { return }
        switch accion {
        case "hecho":
            await aplicar(id, cuerpo: ["done": true])
        case "hora":
            let nueva = Date(timeIntervalSinceNow: 3600)
            // Se programa ya, por si no hay conexión
            let copia = (original.mutableCopy() as? UNMutableNotificationContent) ?? UNMutableNotificationContent()
            copia.attachments = []
            try? await centro.add(UNNotificationRequest(identifier: id, content: copia, trigger: UNTimeIntervalNotificationTrigger(timeInterval: 3600, repeats: false)))
            await aplicar(id, cuerpo: ["dueAt": Fecha.escribir(nueva)])
        case "otro":
            SistemaPlugin.avisar("abrir", ["path": "/reminders?posponer=\(id)"])
        case "tarde":
            // Se programa ya, por si no hay conexión
            let cuando = Regalos.aplazar(id)
            let copia = (original.mutableCopy() as? UNMutableNotificationContent) ?? UNMutableNotificationContent()
            copia.attachments = []
            try? await centro.add(UNNotificationRequest(identifier: id, content: copia, trigger: UNTimeIntervalNotificationTrigger(timeInterval: max(60, cuando.timeIntervalSinceNow), repeats: false)))
            await sincronizar()
        case "callar":
            Regalos.callar(id)
            let suyas = await centro.pendingNotificationRequests().map(\.identifier).filter { $0.hasPrefix("regalo|\(id)|s") }
            centro.removePendingNotificationRequests(withIdentifiers: suyas)
            await sincronizar()
        case "escribir", "llamar", "correo":
            // Abre la app de mensajes, teléfono o correo; si este aparato no puede, la ficha
            guard let url = datos[accion].flatMap(URL.init(string:)), await UIApplication.shared.open(url) else {
                if let path = datos["path"] { SistemaPlugin.avisar("abrir", ["path": path]) }
                return
            }
        case "llegar":
            var c = URLComponents(string: "https://maps.apple.com/")!
            c.queryItems = [URLQueryItem(name: "daddr", value: datos["lugar"] ?? "")]
            if let url = c.url { await UIApplication.shared.open(url) }
        case UNNotificationDefaultActionIdentifier:
            if let path = datos["path"] { SistemaPlugin.avisar("abrir", ["path": path]) }
        default: break
        }
    }
}

extension Avisos: UNUserNotificationCenterDelegate {
    /// Con Agendario abierto también se ven
    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                            withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
        done([.banner, .list, .sound, .badge])
        SistemaPlugin.avisar("cambio", [:])
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive r: UNNotificationResponse, withCompletionHandler done: @escaping () -> Void) {
        Task { @MainActor in
            await responder(r.actionIdentifier, r.notification.request.content)
            done()
        }
    }
}
