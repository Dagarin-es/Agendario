import AppIntents
import SwiftUI
import WidgetKit

// MARK: - Elegir calendarios

struct CalendarioElegido: AppEntity {
    static var typeDisplayRepresentation: TypeDisplayRepresentation { "Calendario" }
    static var defaultQuery: BuscaCalendarios { BuscaCalendarios() }
    let id: String
    let nombre: String
    var displayRepresentation: DisplayRepresentation { DisplayRepresentation(title: "\(nombre)") }
}

struct BuscaCalendarios: EntityQuery {
    private func todos() -> [CalendarioElegido] { (Almacen.widgets()?.calendar?.calendars ?? []).map { CalendarioElegido(id: $0.key, nombre: $0.name) } }
    func entities(for ids: [String]) async throws -> [CalendarioElegido] { todos().filter { ids.contains($0.id) } }
    func suggestedEntities() async throws -> [CalendarioElegido] { todos() }
}

struct AjustesCalendario: WidgetConfigurationIntent {
    static var title: LocalizedStringResource { "Calendarios" }
    static var description: IntentDescription { "Sin elegir ninguno se ven todos." }
    @Parameter(title: "Calendarios") var calendarios: [CalendarioElegido]?
}

// MARK: - Eventos por día

struct Evento: Identifiable {
    let id: String, titulo: String, lugar: String, ruta: String?
    let inicio: Date, fin: Date
    let todoElDia: Bool
    let color: Color, colorHex: String
}

/// Los de todo el día cuentan en fechas UTC y los demás en la zona de este aparato, como en la web y en Android.
struct AgendaPorDias {
    private(set) var dias: [String: [Evento]] = [:]
    private(set) var finales: [Date] = []

    init(_ d: DatosWidgets?, _ elegidos: [CalendarioElegido]?) {
        guard let a = d?.calendar else { return }
        let claves = Set((elegidos ?? []).map(\.id))
        let colores = Dictionary(a.calendars.map { ($0.key, $0.color) }, uniquingKeysWith: { x, _ in x })
        var utc = Calendar(identifier: .gregorian)
        utc.timeZone = TimeZone(identifier: "UTC")!
        for (i, e) in a.events.enumerated() where claves.isEmpty || claves.contains(e.cal) {
            guard let inicio = Fecha.leer(e.start) else { continue }
            let fin = max(Fecha.leer(e.end) ?? inicio, inicio)
            let hex = colores[e.cal] ?? "#4f46e5"
            let x = Evento(id: "\(i)", titulo: e.title.isEmpty ? "(sin título)" : e.title, lugar: e.place, ruta: e.own ? e.id.map { "upcoming?vista=citas&c=\($0)" } : nil, inicio: inicio, fin: fin, todoElDia: e.allDay, color: Color(hex: hex), colorHex: hex)
            if !e.allDay { finales.append(fin) }
            for n in 0..<62 {
                if e.allDay {
                    let dia = inicio.addingTimeInterval(Double(n) * 86_400)
                    if n > 0 && dia >= fin { break }
                    let c = utc.dateComponents([.year, .month, .day], from: dia)
                    dias[String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!), default: []].append(x)
                } else {
                    let cal = Calendar.current
                    guard let dia = cal.date(byAdding: .day, value: n, to: cal.startOfDay(for: inicio)), n == 0 || dia < fin else { break }
                    dias[Dia.clave(dia), default: []].append(x)
                }
            }
        }
        for k in dias.keys { dias[k]!.sort { $0.todoElDia != $1.todoElDia ? $0.todoElDia : $0.inicio < $1.inicio } }
    }

    subscript(_ d: Date) -> [Evento] { dias[Dia.clave(d)] ?? [] }

    /// Desde hoy, lo que aún no ha terminado
    func proximos(_ ahora: Date) -> [(Date, [Evento])] {
        let hoy = Dia.clave(ahora)
        return dias.keys.filter { $0 >= hoy }.sorted().compactMap { k in
            let xs = dias[k]!.filter { $0.todoElDia || $0.fin > ahora }
            return xs.isEmpty ? nil : Dia.leer(k).map { ($0, xs) }
        }
    }
}

struct ProveedorCalendario: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> Entrada<AjustesCalendario> { Entrada(date: .now, datos: nil, ajustes: .init()) }
    func snapshot(for c: AjustesCalendario, in context: Context) async -> Entrada<AjustesCalendario> { Entrada(date: .now, datos: context.isPreview ? Almacen.widgets() : await Cargador.shared.datos(), ajustes: c) }
    func timeline(for c: AjustesCalendario, in context: Context) async -> Timeline<Entrada<AjustesCalendario>> {
        let d = await Cargador.shared.datos()
        // Un cambio cada vez que termina un evento de hoy
        return Entrada.linea(d, c, cambios: AgendaPorDias(d, c.calendarios).finales.filter { $0 > .now }.sorted().prefix(12).map { $0 })
    }
}

private func rutaDia(_ d: Date, mes: Bool = false) -> String { "upcoming?vista=calendario&v=\(mes ? "month" : "week")&d=\(Dia.clave(d))" }
private func nuevaCita(_ d: Date) -> String { "upcoming?vista=calendario&nueva=1&d=\(Dia.clave(d))" }

// MARK: - Agenda

struct FilaEvento: View {
    let x: Evento, dia: Date
    var body: some View {
        Ir(x.ruta ?? rutaDia(dia)) {
            HStack(spacing: 8) {
                RoundedRectangle(cornerRadius: 2).fill(x.color).frame(width: 4)
                VStack(alignment: .leading, spacing: 0) {
                    Text(x.titulo).font(.subheadline.weight(.semibold)).lineLimit(1)
                    Text([x.todoElDia ? "Todo el día" : "\(Dia.texto(x.inicio, "jmm"))–\(Dia.texto(x.fin, "jmm"))", x.lugar].filter { !$0.isEmpty }.joined(separator: " · ")).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                }
                Spacer(minLength: 0)
            }.frame(height: 34)
        }
    }
}

struct ListaAgenda: View {
    let dias: [(Date, [Evento])], ahora: Date, alto: CGFloat

    /// Lo que cabe: 18 puntos por día y 38 por evento
    private var visibles: [(Date, [Evento])] {
        var libre = alto, out: [(Date, [Evento])] = []
        for (dia, xs) in dias {
            let n = min(xs.count, Int((libre - 18) / 38))
            if n < 1 { break }
            out.append((dia, Array(xs.prefix(n))))
            libre -= 18 + CGFloat(n) * 38
            if n < xs.count { break }
        }
        return out
    }
    private func nombre(_ d: Date) -> String {
        let n = Dia.faltan(Dia.clave(d), desde: ahora)
        let texto = Dia.texto(d, "EEEEdMMMM")
        return n == 0 ? "Hoy · \(texto)" : n == 1 ? "Mañana · \(texto)" : texto.conMayuscula
    }
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            ForEach(visibles, id: \.0) { dia, xs in
                Text(nombre(dia)).font(.caption2.weight(.semibold)).foregroundStyle(.secondary).lineLimit(1).frame(height: 14)
                ForEach(xs) { FilaEvento(x: $0, dia: dia) }
            }
        }.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
}

struct VistaAgenda: View {
    @Environment(\.widgetFamily) private var tamano
    let e: Entrada<AjustesCalendario>
    var body: some View {
        let dias = AgendaPorDias(e.datos, e.ajustes.calendarios).proximos(e.date)
        switch tamano {
        case .accessoryRectangular, .accessoryInline:
            if let (dia, xs) = dias.first, let x = xs.first {
                let hoy = Calendar.current.isDate(dia, inSameDayAs: e.date)
                let cuando = (hoy ? "" : Dia.texto(dia, "EEEd") + " ") + (x.todoElDia ? "Todo el día" : Dia.texto(x.inicio, "jmm"))
                if tamano == .accessoryInline { Text("\(cuando) \(x.titulo)").widgetURL(enlace(x.ruta ?? rutaDia(dia))) }
                else {
                    VStack(alignment: .leading, spacing: 0) {
                        Text(cuando).font(.caption.weight(.semibold)).widgetAccentable()
                        Text(x.titulo).font(.headline).lineLimit(1)
                        Text(x.lugar).font(.caption).lineLimit(1)
                    }.frame(maxWidth: .infinity, alignment: .leading).widgetURL(enlace(x.ruta ?? rutaDia(dia))).fondo()
                }
            } else { Text("Nada en la agenda").fondo() }
        case .systemMedium where !dias.isEmpty:
            // Poco alto: tres filas con el día a la izquierda
            let filas = Array(dias.flatMap { dia, xs in xs.enumerated().map { (dia, $0.element, $0.offset == 0) } }.prefix(3))
            HStack(alignment: .top) {
                VStack(spacing: 6) {
                    ForEach(filas.indices, id: \.self) { i in
                        let (dia, x, primero) = filas[i]
                        HStack(spacing: 8) {
                            VStack(spacing: 0) {
                                if primero {
                                    Text(Dia.texto(dia, "EEE").uppercased()).font(.system(size: 9, weight: .bold)).foregroundStyle(.secondary)
                                    NumeroDia(d: dia, hoy: Calendar.current.isDate(dia, inSameDayAs: e.date))
                                }
                            }.frame(width: 30)
                            FilaEvento(x: x, dia: dia)
                        }.frame(height: 38)
                    }
                    Spacer(minLength: 0)
                }
                Mas(ruta: nuevaCita(e.date), que: "Nueva cita")
            }.widgetURL(enlace(rutaDia(e.date))).fondo()
        default:
            VStack(spacing: 6) {
                HStack {
                    Titulo(texto: "Agenda", icono: "calendar.day.timeline.left")
                    Spacer()
                    if tamano != .systemSmall { Mas(ruta: nuevaCita(e.date), que: "Nueva cita") }
                }
                if dias.isEmpty { Vacio(icono: "calendar", texto: "Nada en la agenda", datos: e.datos) }
                else { GeometryReader { g in ListaAgenda(dias: dias, ahora: e.date, alto: g.size.height) } }
            }.widgetURL(enlace(rutaDia(e.date))).fondo()
        }
    }
}

struct WidgetAgenda: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "agenda", intent: AjustesCalendario.self, provider: ProveedorCalendario()) { VistaAgenda(e: $0) }
            .configurationDisplayName("Agenda").description("Tus próximas citas y eventos, de los calendarios que elijas.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular, .accessoryInline])
    }
}

// MARK: - Calendario

/// Flechas del mes: lo guardado llega hasta el mes que viene
struct CambiarMes: AppIntent {
    static var title: LocalizedStringResource { "Cambiar de mes" }
    static var isDiscoverable: Bool { false }
    @Parameter(title: "Mes") var mes: Int
    init() {}
    init(_ mes: Int) { self.mes = mes }
    func perform() async throws -> some IntentResult {
        Almacen.ajustes.set(mes, forKey: "mesWidget")
        Almacen.ajustes.set(Dia.clave(.now), forKey: "mesWidgetDia")
        return .result()
    }
    /// 0 = este mes · 1 = el que viene. Al día siguiente vuelve solo al actual.
    static func actual(_ hoy: Date) -> Int { Almacen.ajustes.string(forKey: "mesWidgetDia") == Dia.clave(hoy) ? Almacen.ajustes.integer(forKey: "mesWidget") : 0 }
}

private let cabeceras = ["L", "M", "X", "J", "V", "S", "D"]

struct NumeroDia: View {
    let d: Date, hoy: Bool
    var tam: CGFloat = 13
    var body: some View {
        Text("\(Calendar.current.component(.day, from: d))").font(.system(size: tam, weight: hoy ? .bold : .medium)).monospacedDigit()
            .foregroundStyle(hoy ? AnyShapeStyle(.background) : AnyShapeStyle(.primary))
            .frame(width: tam * 1.8, height: tam * 1.8).background { if hoy { Circle().fill(Tono()).widgetAccentable() } }
    }
}

struct Mes: View {
    let agenda: AgendaPorDias, hoy: Date
    var body: some View {
        let cual = CambiarMes.actual(hoy), cal = Calendar.current
        let este = cal.date(from: cal.dateComponents([.year, .month], from: hoy))!
        let primero = cal.date(byAdding: .month, value: cual, to: este)!
        let hueco = (cal.component(.weekday, from: primero) + 5) % 7
        let dias = cal.range(of: .day, in: .month, for: primero)!.count
        let semanas = (hueco + dias + 6) / 7
        VStack(spacing: 4) {
            HStack(spacing: 6) {
                Text(Dia.texto(primero, "MMMMyyyy").conMayuscula).font(.headline).foregroundStyle(Tono()).lineLimit(1).minimumScaleFactor(0.7).widgetAccentable()
                Spacer(minLength: 4)
                flecha("chevron.left", "Mes anterior", a: 0, activa: cual == 1)
                flecha("chevron.right", "Mes siguiente", a: 1, activa: cual == 0)
                Mas(ruta: nuevaCita(hoy), que: "Nueva cita")
            }
            HStack(spacing: 0) { ForEach(cabeceras, id: \.self) { Text($0).font(.caption2.weight(.semibold)).foregroundStyle(.secondary).frame(maxWidth: .infinity) } }
            ForEach(0..<semanas, id: \.self) { s in
                HStack(spacing: 0) {
                    ForEach(0..<7, id: \.self) { i in
                        let n = s * 7 + i - hueco
                        if n >= 0 && n < dias, let d = cal.date(byAdding: .day, value: n, to: primero) { celda(d) } else { Color.clear.frame(maxWidth: .infinity, maxHeight: .infinity) }
                    }
                }
            }
        }
    }
    private func flecha(_ icono: String, _ que: String, a mes: Int, activa: Bool) -> some View {
        Button(intent: CambiarMes(mes)) { Image(systemName: icono).font(.footnote.weight(.bold)).foregroundStyle(Tono()).frame(width: 28, height: 28).background(Circle().fill(Tono().opacity(0.15))) }
            .buttonStyle(.plain).opacity(activa ? 1 : 0.35).disabled(!activa).accessibilityLabel(que)
    }
    private func celda(_ d: Date) -> some View {
        let xs = agenda[d]
        var vistos = Set<String>()
        let colores = xs.filter { vistos.insert($0.colorHex).inserted }.prefix(4).map(\.color)
        return Ir(rutaDia(d, mes: true)) {
            VStack(spacing: 2) {
                NumeroDia(d: d, hoy: Calendar.current.isDate(d, inSameDayAs: hoy))
                HStack(spacing: 2) { ForEach(colores.indices, id: \.self) { Circle().fill(colores[$0]).frame(width: 5, height: 5) } }.frame(height: 5)
            }.frame(maxWidth: .infinity, maxHeight: .infinity)
        }.accessibilityLabel(Dia.texto(d, "EEEEdMMMM") + (xs.isEmpty ? "" : ", \(xs.count == 1 ? "1 evento" : "\(xs.count) eventos")"))
    }
}

struct Semana: View {
    let agenda: AgendaPorDias, hoy: Date
    var body: some View {
        let cal = Calendar.current
        let lunes = cal.date(byAdding: .day, value: -((cal.component(.weekday, from: hoy) + 5) % 7), to: cal.startOfDay(for: hoy))!
        HStack(spacing: 4) {
            ForEach(0..<7, id: \.self) { i in
                let d = cal.date(byAdding: .day, value: i, to: lunes)!, xs = agenda[d]
                Ir(rutaDia(d)) {
                    VStack(spacing: 2) {
                        Text(cabeceras[i]).font(.caption2.weight(.semibold)).foregroundStyle(.secondary)
                        NumeroDia(d: d, hoy: cal.isDate(d, inSameDayAs: hoy))
                        ForEach(xs.prefix(xs.count > 4 ? 3 : 4)) { x in
                            Text(x.titulo).font(.system(size: 9, weight: .semibold)).lineLimit(1).truncationMode(.tail).padding(.horizontal, 3).frame(maxWidth: .infinity, minHeight: 14, alignment: .leading)
                                .background(RoundedRectangle(cornerRadius: 4).fill(x.color.opacity(0.25))).overlay(alignment: .leading) { Capsule().fill(x.color).frame(width: 2) }
                        }
                        if xs.count > 4 { Text("+\(xs.count - 3)").font(.system(size: 9, weight: .semibold)).foregroundStyle(.secondary) }
                        Spacer(minLength: 0)
                    }.frame(maxWidth: .infinity)
                }
            }
        }
    }
}

struct VistaCalendario: View {
    @Environment(\.widgetFamily) private var tamano
    let e: Entrada<AjustesCalendario>
    var body: some View {
        let agenda = AgendaPorDias(e.datos, e.ajustes.calendarios)
        Group {
            if tamano == .systemMedium { Semana(agenda: agenda, hoy: e.date) }
            else if tamano == .systemExtraLarge {
                HStack(spacing: 20) {
                    Mes(agenda: agenda, hoy: e.date)
                    let dias = agenda.proximos(e.date)
                    if dias.isEmpty { Vacio(icono: "calendar", texto: "Nada en la agenda", datos: e.datos) }
                    else { GeometryReader { g in ListaAgenda(dias: dias, ahora: e.date, alto: g.size.height) } }
                }
            } else { Mes(agenda: agenda, hoy: e.date) }
        }.widgetURL(enlace(rutaDia(e.date, mes: tamano != .systemMedium))).fondo()
    }
}

struct WidgetCalendario: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "calendario", intent: AjustesCalendario.self, provider: ProveedorCalendario()) { VistaCalendario(e: $0) }
            .configurationDisplayName("Calendario").description("La semana o el mes, con los colores de tus calendarios.")
            .supportedFamilies([.systemMedium, .systemLarge, .systemExtraLarge])
    }
}

@main
struct WidgetsDeAgendario: WidgetBundle {
    var body: some Widget {
        WidgetCalendario()
        WidgetAgenda()
        WidgetFechas()
        WidgetEfemerides()
        WidgetFavoritos()
        WidgetIdea()
    }
}
