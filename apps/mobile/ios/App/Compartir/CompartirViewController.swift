import UIKit
import UniformTypeIdentifiers

/*
 * «Compartir → Agendario»: recoge el enlace, el texto o la imagen, los deja en el grupo de la app y abre Agendario, que
 * pregunta qué hacer con ellos (idea de regalo, dirección, red social o foto de un contacto).
 */
@objc(CompartirViewController)
class CompartirViewController: UIViewController {
    private let rueda = UIActivityIndicatorView(style: .large)

    override func viewDidLoad() {
        super.viewDidLoad()
        rueda.translatesAutoresizingMaskIntoConstraints = false
        rueda.startAnimating()
        view.addSubview(rueda)
        NSLayoutConstraint.activate([rueda.centerXAnchor.constraint(equalTo: view.centerXAnchor), rueda.centerYAnchor.constraint(equalTo: view.centerYAnchor)])
        Task { await recoger() }
    }

    @MainActor private func recoger() async {
        let items = (extensionContext?.inputItems as? [NSExtensionItem]) ?? []
        let adjuntos = items.flatMap { $0.attachments ?? [] }
        var enlace: String?, texto: String?, imagen: Data?
        for a in adjuntos {
            if enlace == nil, a.hasItemConformingToTypeIdentifier(UTType.url.identifier), let u = try? await a.loadItem(forTypeIdentifier: UTType.url.identifier) as? URL, !u.isFileURL { enlace = u.absoluteString }
            if texto == nil, a.hasItemConformingToTypeIdentifier(UTType.plainText.identifier) { texto = try? await a.loadItem(forTypeIdentifier: UTType.plainText.identifier) as? String }
        }
        if enlace == nil, texto?.contains("http") != true, let a = adjuntos.first(where: { $0.hasItemConformingToTypeIdentifier(UTType.image.identifier) }) { imagen = await leerImagen(a) }

        let titulo = items.compactMap { $0.attributedTitle?.string ?? $0.attributedContentText?.string }.first { !$0.isEmpty } ?? ""
        var datos = ["cuando": String(Date().timeIntervalSince1970)]
        let carpeta = Almacen.carpeta
        if let imagen {
            guard (try? imagen.write(to: carpeta.appendingPathComponent("compartido.jpg"), options: Almacen.escritura)) != nil else { return fallo() }
            datos["imagen"] = "1"
        } else {
            var partes: [String] = []
            if let t = texto, t != enlace { partes.append(t) }
            if let e = enlace, texto?.contains(e) != true { partes.append(e) }
            guard !partes.isEmpty else { return fallo() }
            datos["texto"] = partes.joined(separator: "\n")
            if !partes.contains(titulo) { datos["titulo"] = titulo }
        }
        guard let json = try? JSONSerialization.data(withJSONObject: datos), (try? json.write(to: carpeta.appendingPathComponent("compartido.json"), options: Almacen.escritura)) != nil else { return fallo() }
        abrirAgendario()
    }

    /// Reducida al leerla: a las extensiones iOS les da muy poca memoria
    private func leerImagen(_ a: NSItemProvider) async -> Data? {
        await withCheckedContinuation { listo in
            a.loadFileRepresentation(forTypeIdentifier: UTType.image.identifier) { url, _ in
                if let url, let src = CGImageSourceCreateWithURL(url as CFURL, nil) { return listo.resume(returning: Fotos.reducir(src, a: 2048, calidad: 0.9)) }
                a.loadDataRepresentation(forTypeIdentifier: UTType.image.identifier) { data, _ in
                    listo.resume(returning: data.flatMap { CGImageSourceCreateWithData($0 as CFData, nil) }.flatMap { Fotos.reducir($0, a: 2048, calidad: 0.9) })
                }
            }
        }
    }

    private func abrirAgendario() {
        let url = URL(string: "agendario://compartir")!
        var quien: UIResponder? = self
        while let r = quien {
            if let app = r as? UIApplication {
                app.open(url, options: [:]) { [weak self] ok in ok ? self?.terminar() : self?.mensaje("Guardado", "Abre Agendario para terminar.") }
                return
            }
            quien = r.next
        }
        mensaje("Guardado", "Abre Agendario para terminar.")
    }

    private func terminar() { extensionContext?.completeRequest(returningItems: nil) }
    private func fallo() { mensaje("No se ha podido compartir", "Agendario admite enlaces, textos e imágenes.") }

    private func mensaje(_ titulo: String, _ texto: String) {
        rueda.stopAnimating()
        let a = UIAlertController(title: titulo, message: texto, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Aceptar", style: .default) { [weak self] _ in self?.terminar() })
        present(a, animated: true)
    }
}
