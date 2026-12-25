import AppIntents
import SwiftUI
import WidgetKit

enum Aspecto: String, AppEnum {
    case fichas, lista
    static var typeDisplayRepresentation: TypeDisplayRepresentation { "Aspecto" }
    static var caseDisplayRepresentations: [Aspecto: DisplayRepresentation] { [.fichas: "Fichas", .lista: "Lista"] }
}

struct AjustesFechas: WidgetConfigurationIntent {
    static var title: LocalizedStringResource { "Aspecto" }
    @Parameter(title: "Aspecto", default: .fichas) var aspecto: Aspecto
}

struct ProveedorFechas: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> Entrada<AjustesFechas> { Entrada(date: .now, datos: nil, ajustes: .init()) }
    func snapshot(for c: AjustesFechas, in context: Context) async -> Entrada<AjustesFechas> { Entrada(date: .now, datos: context.isPreview ? Almacen.widgets() : await Cargador.shared.datos(), ajustes: c) }
    func timeline(for c: AjustesFechas, in context: Context) async -> Timeline<Entrada<AjustesFechas>> { .init(entries: Entrada.linea(await Cargador.shared.datos(), c).entries, policy: .after(.now.addingTimeInterval(3600))) }
}

/// Una fecha por enseñar: cumpleaños, aniversario… o efeméride
struct Celebracion: Identifiable {
    let id: String, foto: (String, String), conFoto: Bool, emoji: String, titulo: String, detalle: String, dias: Int, ruta: String
    /// Semáforo del regalo, como en Android: verde comprado, ámbar y rojo según lo que falte
    let regalo: Color?

    static func proximas(_ d: DatosWidgets?, _ hoy: Date) -> [Celebracion] {
        (d?.next ?? []).enumerated().compactMap { i, e in
            let dias = Dia.faltan(e.date, desde: hoy)
            guard dias >= 0 else { return nil }
            let color: Color? = e.gift.map { ["bought", "given"].contains($0) ? .green : dias <= 15 ? .red : dias <= 30 ? .orange : .gray }
            return Celebracion(id: "\(i)\(e.contactId)", foto: ("c", e.contactId), conFoto: FotoGuardada.hay("c", e.contactId), emoji: e.emoji, titulo: e.name, detalle: e.label, dias: dias, ruta: "contacts/\(e.contactId)", regalo: color)
        }
    }
    static func efemerides(_ d: DatosWidgets?, _ hoy: Date) -> [Celebracion] {
        (d?.efemerides ?? []).compactMap { e in
            let dias = Dia.faltan(e.date, desde: hoy)
            guard dias >= 0 else { return nil }
            let detalle = e.years.map { $0 > 0 ? ($0 == 1 ? "1 año" : "\($0) años") : "" } ?? ""
            return Celebracion(id: e.id, foto: ("e", e.id), conFoto: FotoGuardada.hay("e", e.id), emoji: e.emoji, titulo: e.title, detalle: detalle, dias: dias, ruta: "upcoming?vista=efemerides&e=\(e.id)", regalo: nil)
        }
    }
}

struct Ficha: View {
    let x: Celebracion
    var grande = false
    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            HStack(alignment: .top) {
                if !x.conFoto { Text(x.emoji).font(grande ? .largeTitle : .title3) }
                Spacer(minLength: 0)
                if let r = x.regalo { Circle().fill(r).overlay(Circle().stroke(.white, lineWidth: 1.5)).frame(width: 12, height: 12).accessibilityLabel(r == .green ? "Regalo comprado" : "Falta el regalo") }
            }
            Spacer(minLength: 0)
            Text(x.titulo).font(grande ? .headline : .subheadline.weight(.semibold)).lineLimit(grande ? 2 : 1).minimumScaleFactor(0.8).multilineTextAlignment(.leading)
            Text([x.conFoto ? x.emoji : "", x.detalle].filter { !$0.isEmpty }.joined(separator: " ")).font(.caption).lineLimit(1).opacity(0.85)
            Text(Dia.cuando(x.dias)).font(.caption.weight(.bold)).lineLimit(1)
        }
        .foregroundStyle(x.conFoto ? AnyShapeStyle(.white) : AnyShapeStyle(.primary))
        .padding(grande ? 14 : 10)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .background {
            if x.conFoto {
                Color.clear.overlay { FotoGuardada(tipo: x.foto.0, id: x.foto.1) }.clipped()
                    .overlay(LinearGradient(colors: [.clear, .black.opacity(0.75)], startPoint: .init(x: 0.5, y: 0.3), endPoint: .bottom))
            } else { Rectangle().fill(Tono().opacity(0.12)) }
        }
    }
}

struct Fila: View {
    let x: Celebracion
    var body: some View {
        HStack(spacing: 10) {
            Group {
                if x.conFoto { Color.clear.overlay { FotoGuardada(tipo: x.foto.0, id: x.foto.1) }.clipShape(Circle()) }
                else { Text(x.emoji).font(.title3).frame(maxWidth: .infinity, maxHeight: .infinity).background(Circle().fill(Tono().opacity(0.12))) }
            }.frame(width: 34, height: 34)
            VStack(alignment: .leading, spacing: 0) {
                Text(x.titulo).font(.subheadline.weight(.semibold)).lineLimit(1)
                if !x.detalle.isEmpty { Text(x.detalle).font(.caption).foregroundStyle(.secondary).lineLimit(1) }
            }
            Spacer(minLength: 4)
            Text(Dia.cuando(x.dias)).font(.caption.weight(.semibold)).foregroundStyle(x.dias <= 1 ? AnyShapeStyle(Tono()) : AnyShapeStyle(.secondary)).lineLimit(1).fixedSize()
            if let r = x.regalo { Circle().fill(r).frame(width: 9, height: 9) }
        }.frame(maxHeight: .infinity)
    }
}

struct VistaFechas: View {
    @Environment(\.widgetFamily) private var tamano
    let lista: [Celebracion]
    let datos: DatosWidgets?
    let aspecto: Aspecto
    let nombre: String, icono: String, vacio: String, ruta: String

    var body: some View {
        contenido.widgetURL(enlace(tamano == .systemSmall || accesorio ? lista.first?.ruta ?? ruta : ruta))
    }
    private var accesorio: Bool { [.accessoryInline, .accessoryCircular, .accessoryRectangular].contains(tamano) }

    @ViewBuilder private var contenido: some View {
        switch tamano {
        case .accessoryInline:
            if let x = lista.first { Text("\(x.titulo) · \(Dia.cuando(x.dias))") } else { Text(vacio) }
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 1) {
                if lista.isEmpty { Text(vacio) }
                ForEach(lista.prefix(3)) { x in
                    HStack(spacing: 4) { Text(x.titulo).fontWeight(.semibold).lineLimit(1); Spacer(minLength: 2); Text(Dia.cuando(x.dias)).lineLimit(1).fixedSize() }.font(.caption)
                }
            }.frame(maxWidth: .infinity, alignment: .leading).fondo()
        case .systemSmall:
            if let x = lista.first {
                if aspecto == .fichas { Ficha(x: x, grande: true).fondo() }
                else { VStack(alignment: .leading, spacing: 4) { Titulo(texto: nombre, icono: icono); ForEach(lista.prefix(3)) { x in
                    VStack(alignment: .leading, spacing: 0) { Text(x.titulo).font(.subheadline.weight(.semibold)).lineLimit(1); Text(Dia.cuando(x.dias)).font(.caption).foregroundStyle(.secondary) }.frame(maxHeight: .infinity)
                } }.frame(maxWidth: .infinity, alignment: .leading).padding(14).fondo() }
            } else { Vacio(icono: icono, texto: vacio, datos: datos).padding().fondo() }
        default:
            if lista.isEmpty { Vacio(icono: icono, texto: vacio, datos: datos).padding().fondo() }
            else if aspecto == .fichas { fichas.padding(10).fondo() }
            else { filas.padding(14).fondo() }
        }
    }

    private var fichas: some View {
        let (columnas, maximo) = tamano == .systemMedium ? (2, 2) : tamano == .systemLarge ? (2, 6) : (4, 8)
        let xs = Array(lista.prefix(maximo))
        let grupos = stride(from: 0, to: xs.count, by: columnas).map { Array(xs[$0..<min($0 + columnas, xs.count)]) }
        return VStack(spacing: 8) {
            ForEach(grupos.indices, id: \.self) { i in
                HStack(spacing: 8) {
                    ForEach(grupos[i]) { x in Ir(x.ruta) { Ficha(x: x, grande: tamano == .systemMedium).clipShape(ContainerRelativeShape()) } }
                }
            }
        }
    }
    private var filas: some View {
        let alto = tamano == .systemMedium ? 3 : 7
        let xs = Array(lista.prefix(tamano == .systemExtraLarge ? alto * 2 : alto))
        return VStack(alignment: .leading, spacing: 4) {
            Titulo(texto: nombre, icono: icono)
            HStack(alignment: .top, spacing: 20) {
                ForEach(Array(stride(from: 0, to: xs.count, by: alto)), id: \.self) { i in
                    VStack(spacing: 2) { ForEach(xs[i..<min(i + alto, xs.count)]) { x in Ir(x.ruta) { Fila(x: x) } } }
                }
            }
        }
    }
}

struct WidgetFechas: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "fechas", intent: AjustesFechas.self, provider: ProveedorFechas()) { e in
            VistaFechas(lista: Celebracion.proximas(e.datos, e.date), datos: e.datos, aspecto: e.ajustes.aspecto, nombre: "Próximas fechas", icono: "birthday.cake", vacio: "No hay fechas próximas", ruta: "upcoming")
        }
        .configurationDisplayName("Próximas fechas").description("Cumpleaños y fechas de tus contactos, con el estado del regalo.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .systemExtraLarge, .accessoryRectangular, .accessoryInline]).contentMarginsDisabled()
    }
}

struct WidgetEfemerides: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "efemerides", intent: AjustesFechas.self, provider: ProveedorFechas()) { e in
            VistaFechas(lista: Celebracion.efemerides(e.datos, e.date), datos: e.datos, aspecto: e.ajustes.aspecto, nombre: "Efemérides", icono: "star", vacio: "No hay efemérides próximas", ruta: "upcoming?vista=efemerides")
        }
        .configurationDisplayName("Efemérides").description("Tus próximas efemérides, con su foto.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .systemExtraLarge]).contentMarginsDisabled()
    }
}

// MARK: - Favoritos e idea rápida

struct ProveedorSencillo: TimelineProvider {
    func placeholder(in context: Context) -> Entrada<Void> { Entrada(date: .now, datos: nil, ajustes: ()) }
    func getSnapshot(in context: Context, completion: @escaping (Entrada<Void>) -> Void) { completion(Entrada(date: .now, datos: Almacen.widgets(), ajustes: ())) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Entrada<Void>>) -> Void) { Task { completion(Entrada.linea(await Cargador.shared.datos(), ())) } }
}

struct VistaFavoritos: View {
    @Environment(\.widgetFamily) private var tamano
    let datos: DatosWidgets?
    var body: some View {
        let (columnas, filas) = tamano == .systemSmall ? (2, 2) : tamano == .systemMedium ? (4, 2) : tamano == .systemLarge ? (3, 4) : (6, 2)
        let xs = Array((datos?.favorites ?? []).prefix(columnas * filas))
        // Con pocos favoritos, una sola fila y las fotos más grandes
        let cuantas = max(1, min(filas, Int((Double(xs.count) / Double(columnas)).rounded(.up))))
        if xs.isEmpty { Vacio(icono: "star", texto: "Marca contactos con la estrella para verlos aquí", datos: datos).widgetURL(enlace("")).fondo() }
        else {
            VStack(spacing: 8) {
                ForEach(0..<cuantas, id: \.self) { f in
                    HStack(spacing: 8) {
                        ForEach(0..<columnas, id: \.self) { c in
                            if f * columnas + c < xs.count {
                                let x = xs[f * columnas + c]
                                Ir("contacts/\(x.contactId)") {
                                    VStack(spacing: 3) {
                                        Avatar(id: x.contactId, nombre: x.name)
                                        Text(x.name.split(separator: " ").first.map(String.init) ?? x.name).font(.caption2.weight(.medium)).lineLimit(1)
                                    }.frame(maxWidth: .infinity, maxHeight: .infinity)
                                }.accessibilityLabel(x.name)
                            } else if cuantas > 1 { Color.clear.frame(maxWidth: .infinity) }
                        }
                    }
                }
            }.fondo()
        }
    }
}

struct WidgetFavoritos: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "favoritos", provider: ProveedorSencillo()) { VistaFavoritos(datos: $0.datos) }
            .configurationDisplayName("Favoritos").description("Tus contactos favoritos: un toque abre su ficha.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .systemExtraLarge])
    }
}

struct VistaIdea: View {
    @Environment(\.widgetFamily) private var tamano
    var body: some View {
        Group {
            if tamano == .accessoryCircular { ZStack { AccessoryWidgetBackground(); Image(systemName: "gift.fill").font(.title2) } }
            else {
                VStack(alignment: .leading) {
                    Image(systemName: "gift.fill").font(.title).foregroundStyle(Tono()).widgetAccentable()
                    Spacer()
                    Text("Idea de regalo").font(.headline)
                    Text("Apúntala antes de que se te olvide").font(.caption).foregroundStyle(.secondary)
                }.frame(maxWidth: .infinity, alignment: .leading)
            }
        }.widgetURL(enlace("gifts?vista=ideas&nueva=1")).accessibilityLabel("Apuntar una idea de regalo").fondo()
    }
}

struct WidgetIdea: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "idea", provider: ProveedorSencillo()) { _ in VistaIdea() }
            .configurationDisplayName("Idea de regalo").description("Apunta una idea con un toque.")
            .supportedFamilies([.systemSmall, .accessoryCircular])
    }
}
