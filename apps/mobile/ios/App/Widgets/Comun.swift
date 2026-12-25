import SwiftUI
import WidgetKit

// MARK: - Datos

/// Los widgets pintan lo guardado; si tiene más de media hora, lo piden antes al servidor.
actor Cargador {
    static let shared = Cargador()
    private var enMarcha: Task<Void, Never>?

    func datos() async -> DatosWidgets? {
        if Almacen.edadWidgets() > 30, let s = Sesion.actual() {
            if enMarcha == nil {
                enMarcha = Task {
                    guard let data = try? await Red.pedir("/upcoming/widgets", con: s), Sesion.actual() == s else { return }
                    Almacen.guardarWidgets(data)
                    if let d = Almacen.widgets() { await Fotos.traer(contactos: d.contactosConFoto, efemerides: d.efemeridesConFoto, con: s) }
                }
            }
            await enMarcha?.value
            enMarcha = nil
        }
        return Almacen.widgets()
    }
}

struct Entrada<C>: TimelineEntry {
    let date: Date
    let datos: DatosWidgets?
    let ajustes: C
}

extension Entrada {
    /// Ahora, en cada momento indicado y al cambiar de día; se vuelve a pedir en una hora
    static func linea(_ d: DatosWidgets?, _ ajustes: C, cambios: [Date] = []) -> Timeline<Entrada<C>> {
        let ahora = Date(), cal = Calendar.current
        let noches = (1...2).compactMap { cal.date(byAdding: .day, value: $0, to: cal.startOfDay(for: ahora)) }
        let momentos = Set(cambios.filter { $0 > ahora && $0 < noches[1] } + noches).sorted()
        return Timeline(entries: ([ahora] + momentos).map { Entrada(date: $0, datos: d, ajustes: ajustes) }, policy: .after(ahora.addingTimeInterval(3600)))
    }
}

// MARK: - Días

enum Dia {
    /// «2026-12-30» como día de este aparato
    static func leer(_ iso: String) -> Date? {
        let p = iso.prefix(10).split(separator: "-").compactMap { Int($0) }
        return p.count == 3 ? Calendar.current.date(from: DateComponents(year: p[0], month: p[1], day: p[2])) : nil
    }
    static func clave(_ d: Date) -> String {
        let c = Calendar.current.dateComponents([.year, .month, .day], from: d)
        return String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!)
    }
    static func faltan(_ iso: String, desde: Date) -> Int {
        let cal = Calendar.current
        return leer(iso).flatMap { cal.dateComponents([.day], from: cal.startOfDay(for: desde), to: $0).day } ?? 999
    }
    static func cuando(_ dias: Int) -> String { dias <= 0 ? "Hoy" : dias == 1 ? "Mañana" : "En \(dias) días" }
    static func texto(_ d: Date, _ plantilla: String) -> String {
        let f = DateFormatter()
        f.locale = Locale(identifier: "es_ES")
        f.setLocalizedDateFormatFromTemplate(plantilla)
        return f.string(from: d)
    }
}

extension String {
    var conMayuscula: String { prefix(1).uppercased() + dropFirst() }
}

// MARK: - Color y enlaces

extension Color {
    init(hex: String) {
        let n = UInt32(hex.dropFirst().prefix(6), radix: 16) ?? 0x4338CA
        self.init(red: Double(n >> 16 & 255) / 255, green: Double(n >> 8 & 255) / 255, blue: Double(n & 255) / 255)
    }
}

/// El color del tema elegido en Agendario
struct Tono: ShapeStyle {
    func resolve(in e: EnvironmentValues) -> Color {
        let oscuro = e.colorScheme == .dark
        return Color(hex: Almacen.ajustes.string(forKey: oscuro ? "tonoOscuro" : "tono") ?? (oscuro ? "#a5b4fc" : "#4338ca"))
    }
}

func enlace(_ ruta: String) -> URL { URL(string: "agendario://" + ruta) ?? URL(string: "agendario://")! }

// MARK: - Piezas

/// Enlace a una pantalla de Agendario, sin el azul de los enlaces
struct Ir<V: View>: View {
    let ruta: String
    @ViewBuilder let contenido: () -> V
    init(_ ruta: String, @ViewBuilder contenido: @escaping () -> V) { self.ruta = ruta; self.contenido = contenido }
    var body: some View { Link(destination: enlace(ruta), label: contenido).foregroundStyle(Color.primary) }
}

struct FotoGuardada: View {
    let tipo: String, id: String
    var body: some View {
        if let f = Fotos.guardada(tipo, id), let img = UIImage(contentsOfFile: f.path) {
            if #available(iOS 18.0, *) { Image(uiImage: img).resizable().widgetAccentedRenderingMode(.fullColor).scaledToFill() }
            else { Image(uiImage: img).resizable().scaledToFill() }
        }
    }
    static func hay(_ tipo: String, _ id: String) -> Bool { Fotos.guardada(tipo, id) != nil }
}

/// Foto redonda o iniciales
struct Avatar: View {
    let id: String, nombre: String
    private var iniciales: String { nombre.split(separator: " ").prefix(2).compactMap { $0.first.map(String.init) }.joined().uppercased() }
    var body: some View {
        GeometryReader { g in
            ZStack {
                Circle().fill(Tono().opacity(0.18))
                if FotoGuardada.hay("c", id) { FotoGuardada(tipo: "c", id: id).frame(width: g.size.width, height: g.size.width) }
                else { Text(iniciales).font(.system(size: g.size.width * 0.36, weight: .semibold)).foregroundStyle(Tono()) }
            }
            .frame(width: g.size.width, height: g.size.width).clipShape(Circle())
        }
        .aspectRatio(1, contentMode: .fit)
    }
}

/// Lo que se ve cuando no hay nada que enseñar
struct Vacio: View {
    let icono: String, texto: String
    let datos: DatosWidgets?
    var body: some View {
        VStack(spacing: 6) {
            Image(systemName: icono).font(.title2).foregroundStyle(Tono())
            Text(datos == nil ? "Abre Agendario para ver tus datos" : texto).font(.footnote).foregroundStyle(.secondary).multilineTextAlignment(.center)
        }.frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

struct Titulo: View {
    let texto: String, icono: String
    var body: some View {
        Label(texto, systemImage: icono).font(.footnote.weight(.semibold)).foregroundStyle(Tono()).lineLimit(1).widgetAccentable()
    }
}

/// Botón redondo «+» que abre la app
struct Mas: View {
    let ruta: String, que: String
    var body: some View {
        Ir(ruta) {
            Image(systemName: "plus").font(.footnote.weight(.bold)).foregroundStyle(Tono()).frame(width: 28, height: 28).background(Circle().fill(Tono().opacity(0.15)))
        }.accessibilityLabel(que)
    }
}

extension View {
    func fondo() -> some View { containerBackground(.background, for: .widget) }
}
