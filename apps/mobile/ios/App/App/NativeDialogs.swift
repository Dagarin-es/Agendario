import UIKit
import Capacitor

/*
 * Confirmaciones y menús nativos (solo iOS). La web pide y espera la respuesta (lib/nativeDialogs.ts):
 *  - `alert`: el aviso de Apple con uno o dos botones.
 *  - `menu`: el menú desplegable de Apple, abierto sobre el botón de la web que se ha tocado.
 */

struct MenuOption: Codable, Equatable {
    /// Sin `id` es un submenú (con `items`)
    var id: String?
    let title: String
    var subtitle: String?
    /// Nombre del icono de Apple y, si lo lleva, su color
    var symbol: String?
    var color: String?
    var checked: Bool?
    var danger: Bool?
    var disabled: Bool?
    var items: [MenuOption]?
}

struct MenuSection: Codable, Equatable {
    var title: String?
    /// En fila, como iconos (p. ej. Claro · Oscuro · Auto)
    var row: Bool?
    let items: [MenuOption]
}

enum NativeMenu {
    /// Convierte los bloques de la web en un menú de Apple, separados por líneas.
    static func build(title: String = "", _ sections: [MenuSection], onPick: @escaping (String) -> Void) -> UIMenu {
        if sections.count == 1, sections[0].row != true {
            return UIMenu(title: sections[0].title ?? title, children: sections[0].items.map { element($0, onPick) })
        }
        // Con varios bloques, cada uno lleva su título
        return UIMenu(children: sections.map { section in
            let menu = UIMenu(title: section.title ?? "", options: .displayInline, children: section.items.map { element($0, onPick) })
            if section.row == true, #available(iOS 16.0, *) { menu.preferredElementSize = .medium }
            return menu
        })
    }

    private static func element(_ option: MenuOption, _ onPick: @escaping (String) -> Void) -> UIMenuElement {
        var image = option.symbol.flatMap { UIImage(systemName: $0) }
        if let color = option.color.flatMap({ UIColor(hex: $0) }) { image = image?.withTintColor(color, renderingMode: .alwaysOriginal) }
        guard let id = option.id else {
            return UIMenu(title: option.title, image: image, children: (option.items ?? []).map { element($0, onPick) })
        }
        var attributes: UIMenuElement.Attributes = []
        if option.danger == true { attributes.insert(.destructive) }
        if option.disabled == true { attributes.insert(.disabled) }
        let action = UIAction(title: option.title, image: image, attributes: attributes, state: option.checked == true ? .on : .off) { _ in onPick(id) }
        if #available(iOS 16.0, *) { action.subtitle = option.subtitle }
        return action
    }
}

/// Botón invisible sobre el de la web: de él sale el menú y él avisa cuando se cierra.
private final class MenuAnchor: UIButton {
    var onClose: (() -> Void)?

    override func contextMenuInteraction(_ interaction: UIContextMenuInteraction, willEndFor configuration: UIContextMenuConfiguration,
                                         animator: (any UIContextMenuInteractionAnimating)?) {
        super.contextMenuInteraction(interaction, willEndFor: configuration, animator: animator)
        let done = { [weak self] () -> Void in
            // La opción elegida puede llegar justo después del cierre
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { self?.onClose?() }
        }
        if let animator { animator.addCompletion(done) } else { done() }
    }
}

extension NativeBarsPlugin {
    private struct AlertRequest: Codable {
        let title: String
        var message: String?
        let confirm: String
        var cancel: String?
        var danger: Bool?
        var dark: Bool?
        var tint: String?
    }

    private struct MenuRequest: Codable {
        let x: Double, y: Double, width: Double, height: Double
        let sections: [MenuSection]
        var dark: Bool?
        var tint: String?
    }

    private func read<T: Decodable>(_ type: T.Type, _ call: CAPPluginCall) -> T? {
        guard let options = call.options, let data = try? JSONSerialization.data(withJSONObject: options) else { return nil }
        return try? JSONDecoder().decode(type, from: data)
    }

    @objc func alert(_ call: CAPPluginCall) {
        guard let ask = read(AlertRequest.self, call) else { return call.reject("Aviso no válido") }
        DispatchQueue.main.async { [weak self] in
            let alert = UIAlertController(title: ask.title, message: ask.message, preferredStyle: .alert)
            alert.overrideUserInterfaceStyle = ask.dark == true ? .dark : .light
            if let tint = ask.tint.flatMap({ UIColor(hex: $0) }) { alert.view.tintColor = tint }
            if let cancel = ask.cancel {
                alert.addAction(UIAlertAction(title: cancel, style: .cancel) { _ in call.resolve(["ok": false]) })
            }
            let confirm = UIAlertAction(title: ask.confirm, style: ask.danger == true ? .destructive : .default) { _ in call.resolve(["ok": true]) }
            alert.addAction(confirm)
            if ask.danger != true { alert.preferredAction = confirm }
            self?.present(alert, for: call, retries: 20)
        }
    }

    /// Un menú que se está cerrando también cuenta como pantalla presentada: se espera a que termine.
    private func present(_ alert: UIAlertController, for call: CAPPluginCall, retries: Int) {
        guard var top = bars?.parent else { return call.reject("Sin pantalla") }
        while let next = top.presentedViewController, !next.isBeingDismissed { top = next }
        if top.presentedViewController != nil || top.isBeingPresented {
            guard retries > 0 else { return call.reject("Pantalla ocupada") }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) { [weak self] in self?.present(alert, for: call, retries: retries - 1) }
            return
        }
        top.present(alert, animated: true)
    }

    @objc func menu(_ call: CAPPluginCall) {
        guard let ask = read(MenuRequest.self, call) else { return call.reject("Menú no válido") }
        // Antes de iOS 17.4 no se puede abrir un menú por código: la web enseña el suyo
        guard #available(iOS 17.4, *) else { return call.reject("Sin menú nativo") }
        DispatchQueue.main.async { [weak self] in
            guard let host = self?.bars?.parent?.view else { return call.reject("Sin pantalla") }
            var answered = false
            let anchor = MenuAnchor(frame: CGRect(x: ask.x, y: ask.y, width: ask.width, height: ask.height))
            let finish = { [weak anchor] (id: String?) in
                if !answered {
                    answered = true
                    call.resolve(id.map { ["id": $0] } ?? [:])
                }
                if id == nil { anchor?.removeFromSuperview() }
            }
            anchor.onClose = { finish(nil) }
            anchor.overrideUserInterfaceStyle = ask.dark == true ? .dark : .light
            anchor.tintColor = ask.tint.flatMap { UIColor(hex: $0) }
            anchor.menu = NativeMenu.build(ask.sections) { finish($0) }
            anchor.showsMenuAsPrimaryAction = true
            anchor.accessibilityElementsHidden = true
            host.addSubview(anchor)
            anchor.performPrimaryAction()
        }
    }
}
