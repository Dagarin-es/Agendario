import Capacitor
import LocalAuthentication
import UIKit

/*
 * Puente con la web para lo que es del sistema (solo iOS): notificaciones, widgets, enlaces «agendario://» y lo que llega
 * de «Compartir». La otra mitad está en apps/web/src/lib/iosSystem.ts.
 */

@objc(SistemaPlugin)
public class SistemaPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SistemaPlugin"
    public let jsName = "SistemaIOS"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "configurar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "estado", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "ajustar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pedirPermiso", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "abrirAjustes", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "seguirEnlace", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "biometria", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "identificar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "icono", returnType: CAPPluginReturnPromise)
    ]

    private static weak var actual: SistemaPlugin?
    private static var cola: [(String, [String: Any])] = []

    /// Avisa a la web; si aún no ha cargado (la app se acaba de abrir desde un aviso), le llega en cuanto escuche.
    static func avisar(_ evento: String, _ datos: [String: Any]) {
        DispatchQueue.main.async {
            guard let actual else { if evento != "cambio" { cola.append((evento, datos)) }; return }
            actual.notifyListeners(evento, data: datos, retainUntilConsumed: evento != "cambio")
        }
    }

    public override func load() {
        DispatchQueue.main.async {
            Self.actual = self
            for (evento, datos) in Self.cola { self.notifyListeners(evento, data: datos, retainUntilConsumed: true) }
            Self.cola = []
        }
    }

    @objc func configurar(_ call: CAPPluginCall) {
        let servidor = call.getString("server") ?? "", token = call.getString("token") ?? ""
        if let tono = call.getString("tint") { Almacen.ajustes.set(tono, forKey: "tono") }
        if let tono = call.getString("tintDark") { Almacen.ajustes.set(tono, forKey: "tonoOscuro") }
        Task { @MainActor in
            Avisos.shared.configurar(servidor: servidor, token: token)
            call.resolve()
        }
    }

    @MainActor private func situacion() async -> [String: Any] {
        let permiso: String
        switch await Avisos.shared.permiso() {
        case .notDetermined: permiso = "pendiente"
        case .denied: permiso = "no"
        default: permiso = "si"
        }
        return ["permiso": permiso, "activos": Avisos.shared.activos, "sinCalendario": Avisos.shared.saltarCalendario, "programados": await Avisos.shared.pendientes()]
    }

    @objc func estado(_ call: CAPPluginCall) { Task { @MainActor in call.resolve(await situacion()) } }

    @objc func ajustar(_ call: CAPPluginCall) {
        Task { @MainActor in
            if let v = call.getBool("activos") { Avisos.shared.activos = v }
            if let v = call.getBool("sinCalendario") { Avisos.shared.saltarCalendario = v }
            if let v = call.getString("regalos")?.data(using: .utf8), (try? JSONDecoder().decode(ConfigRegalos.self, from: v)) != nil { Almacen.ajustes.set(v, forKey: "avisosRegalos") }
            await Avisos.shared.sincronizar()
            call.resolve(await situacion())
        }
    }

    @objc func pedirPermiso(_ call: CAPPluginCall) {
        Task { @MainActor in
            await Avisos.shared.pedirPermiso()
            await Avisos.shared.sincronizar()
            call.resolve(await situacion())
        }
    }

    @objc func abrirAjustes(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            var destino = UIApplication.openSettingsURLString
            if #available(iOS 16.0, *) { destino = UIApplication.openNotificationSettingsURLString }
            if let url = URL(string: destino) { UIApplication.shared.open(url) }
            call.resolve()
        }
    }

    // MARK: Face ID y Touch ID (para el bloqueo con PIN)

    @objc func biometria(_ call: CAPPluginCall) {
        let c = LAContext()
        let hay = c.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: nil)
        let nombre: String
        switch c.biometryType {
        case .faceID: nombre = "Face ID"
        case .touchID: nombre = "Touch ID"
        default: nombre = ""
        }
        call.resolve(["available": hay && !nombre.isEmpty, "name": nombre])
    }

    @objc func identificar(_ call: CAPPluginCall) {
        let c = LAContext()
        c.localizedFallbackTitle = "Usar el PIN"
        c.localizedCancelTitle = "Cancelar"
        c.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, localizedReason: call.getString("title") ?? "Desbloquear Agendario") { bien, _ in
            if bien { call.resolve() } else { call.reject("No se ha podido comprobar") }
        }
    }

    // MARK: Icono del color del tema

    /// iOS avisa con una ventana cada vez que se cambia, así que solo se pide si es distinto del que hay.
    @objc func icono(_ call: CAPPluginCall) {
        let tema = call.getString("theme") ?? ""
        let nombre = ["ocean", "lagoon", "lavender", "clay", "graphite"].contains(tema) ? "Icono-\(tema)" : nil
        DispatchQueue.main.async {
            guard UIApplication.shared.supportsAlternateIcons, UIApplication.shared.alternateIconName != nombre else { return call.resolve() }
            UIApplication.shared.setAlternateIconName(nombre) { error in
                if let error { call.reject(error.localizedDescription) } else { call.resolve() }
            }
        }
    }

    /// Los enlaces cortos de Mapas de Apple no dicen el sitio: se sigue la redirección (solo a servidores de Apple).
    @objc func seguirEnlace(_ call: CAPPluginCall) {
        guard let texto = call.getString("url"), let url = URL(string: texto), url.scheme == "https", ["maps.apple", "maps.apple.com"].contains(url.host ?? "") else { return call.reject("Enlace no válido") }
        URLSession.shared.dataTask(with: url) { _, res, _ in
            call.resolve(["url": res?.url?.absoluteString ?? texto])
        }.resume()
    }
}

// MARK: - Enlaces y «Compartir»

enum Entrada {
    /// «agendario://…»: desde un widget, una tarea de Todoist o la página de una lista de deseos. Solo rutas conocidas.
    static func abrir(_ url: URL) {
        guard url.scheme == "agendario" else { return }
        if url.host == "compartir" { return recoger() }
        guard let c = URLComponents(url: url, resolvingAgainstBaseURL: false) else { return }
        if url.host == "lista" {
            let enlace = c.queryItems?.first { $0.name == "u" }?.value ?? ""
            guard enlace.count < 400, enlace.range(of: #"^https://[^\s#/]+/?#l=[A-Za-z0-9_-]{40,64}$"#, options: .regularExpression) != nil,
                  let u = enlace.addingPercentEncoding(withAllowedCharacters: .alphanumerics) else { return }
            return SistemaPlugin.avisar("abrir", ["path": "/gifts/remote?u=\(u)"])
        }
        let ruta = "/" + (url.host ?? "") + c.path
        guard ruta.range(of: #"^/(|contacts/[0-9a-fA-F-]{36}|reminders|notes|gifts|upcoming)$"#, options: .regularExpression) != nil else { return }
        SistemaPlugin.avisar("abrir", ["path": ruta + (c.percentEncodedQuery.map { "?\($0)" } ?? "")])
    }

    /// Lo que ha dejado «Compartir» en el grupo. Se recoge una vez.
    static func recoger() {
        let f = Almacen.carpeta.appendingPathComponent("compartido.json")
        guard let data = try? Data(contentsOf: f) else { return }
        try? FileManager.default.removeItem(at: f)
        guard let d = try? JSONSerialization.jsonObject(with: data) as? [String: String] else { return }
        let img = Almacen.carpeta.appendingPathComponent("compartido.jpg")
        defer { try? FileManager.default.removeItem(at: img) }
        // Lo que se quedó a medias hace más de una hora ya no se ofrece
        guard let cuando = d["cuando"].flatMap(Double.init), Date().timeIntervalSince1970 - cuando < 3600 else { return }
        if d["imagen"] != nil {
            if let foto = try? Data(contentsOf: img) { SistemaPlugin.avisar("compartir", ["image": "data:image/jpeg;base64," + foto.base64EncodedString()]) }
        } else {
            SistemaPlugin.avisar("compartir", ["text": d["texto"] ?? "", "title": d["titulo"] ?? ""])
        }
    }
}
