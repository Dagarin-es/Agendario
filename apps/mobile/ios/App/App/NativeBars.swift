import UIKit
import Capacitor

/*
 * Barras nativas de Agendario (solo iOS).
 *
 * La interfaz es una única web. Encima va un UITabBarController de Apple con pantallas vacías y transparentes: solo se
 * ven sus barras, que dibuja el sistema (con Liquid Glass desde iOS 26 y barras normales en los anteriores). Al estar
 * encima de la web, el cristal refracta lo que pasa por debajo.
 *
 * Manda la web: con `NativeBars.update` dice qué pestañas y botones hay; aquí solo se dibujan y se avisa de los toques.
 * Lo que no es un botón deja pasar el toque a la web.
 */

// MARK: - Datos que llegan de la web

struct BarTab: Codable, Equatable {
    let id: String
    let title: String
    let symbol: String
    var badge: String?
}

struct BarOption: Codable, Equatable {
    let id: String
    let title: String
    var checked: Bool?
}

struct BarItem: Codable, Equatable {
    let id: String
    let label: String
    var symbol: String?
    /// Foto de perfil: dirección de la imagen y, si no hay, iniciales
    var image: String?
    var initials: String?
    var prominent: Bool?
    var menu: [BarOption]?
}

struct BarState: Codable, Equatable {
    var visible = false
    var dark = false
    var tint = "#4338ca"
    /// Fondo de lo destacado, con letra blanca encima
    var accent = "#4338ca"
    var title = ""
    var selected: String?
    var tabs: [BarTab] = []
    var left: [BarItem] = []
    var right: [BarItem] = []
}

// MARK: - Plugin

@objc(NativeBarsPlugin)
public class NativeBarsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NativeBarsPlugin"
    public let jsName = "NativeBars"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise)
    ]
    weak var bars: NativeBarsController?

    @objc func update(_ call: CAPPluginCall) {
        guard let options = call.options,
              let data = try? JSONSerialization.data(withJSONObject: options),
              let state = try? JSONDecoder().decode(BarState.self, from: data) else {
            call.reject("Datos de las barras no válidos")
            return
        }
        DispatchQueue.main.async { [weak self] in
            guard let bars = self?.bars else { return call.reject("Sin barras nativas") }
            bars.apply(state)
            call.resolve(bars.insets())
        }
    }
}

// MARK: - Contenedor: la web debajo y las barras encima

class BridgeViewController: CAPBridgeViewController {
    let barsPlugin = NativeBarsPlugin()

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(barsPlugin)
    }
}

class RootViewController: UIViewController {
    private let web = BridgeViewController()
    private let bars = NativeBarsController()

    override func viewDidLoad() {
        super.viewDidLoad()
        web.barsPlugin.bars = bars
        bars.onEvent = { [weak self] name, data in self?.web.barsPlugin.notifyListeners(name, data: data) }

        addChild(web)
        web.view.frame = view.bounds
        web.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(web.view)
        web.didMove(toParent: self)

        addChild(bars)
        let layer = PassthroughView(frame: view.bounds)
        layer.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        layer.isBlank = { [weak self] in self?.bars.isBlank($0, at: $1) ?? true }
        bars.view.frame = layer.bounds
        bars.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        layer.addSubview(bars.view)
        view.addSubview(layer)
        bars.didMove(toParent: self)
        bars.layer = layer
        layer.alpha = 0
        layer.isHidden = true
    }

    override var childForStatusBarStyle: UIViewController? { web }
    override var childForStatusBarHidden: UIViewController? { web }
}

/// Deja pasar a la web los toques que no caen en un botón o una pestaña.
class PassthroughView: UIView {
    var isBlank: (UIView, CGPoint) -> Bool = { _, _ in true }

    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        guard let hit = super.hitTest(point, with: event), hit !== self else { return nil }
        return isBlank(hit, point) ? nil : hit
    }
}

// MARK: - Barras

/// Pantalla vacía de cada pestaña: solo aporta la barra superior y dice cuánto ocupan las barras.
private class EmptyScreen: UIViewController {
    var onLayout: (() -> Void)?

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .clear
        view.accessibilityElementsHidden = true
    }
    override func viewDidLayoutSubviews() { super.viewDidLayoutSubviews(); onLayout?() }
    override func viewSafeAreaInsetsDidChange() { super.viewSafeAreaInsetsDidChange(); onLayout?() }
}

class NativeBarsController: UITabBarController, UITabBarControllerDelegate {
    var onEvent: ((String, [String: Any]) -> Void)?
    weak var layer: UIView?

    private static let searchId = "buscar"
    private var state = BarState()
    private var screens: [(id: String, nav: UINavigationController, root: EmptyScreen)] = []
    private var lastInsets: [String: Double] = [:]
    private var avatars: [String: UIImage] = [:]

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .clear
        delegate = self
        if #available(iOS 18.0, *) { mode = .tabBar }
    }

    // MARK: Lo que pide la web

    func apply(_ new: BarState) {
        let old = state
        guard new != old else { return }
        state = new
        if new.tabs.map(\.id) != old.tabs.map(\.id) { buildTabs() }
        for tab in new.tabs { setBadge(tab.badge, on: tab.id) }

        overrideUserInterfaceStyle = new.dark ? .dark : .light
        let tint = UIColor(hex: new.tint) ?? .systemIndigo
        view.tintColor = tint
        tabBar.tintColor = tint

        let look = new.tint != old.tint || new.accent != old.accent || new.dark != old.dark
        for screen in screens {
            screen.nav.navigationBar.tintColor = tint
            let item = screen.root.navigationItem
            item.title = new.title
            if look || new.left != old.left || item.leftBarButtonItems == nil { item.leftBarButtonItems = new.left.map(button) }
            // UIKit coloca el primero más a la derecha; la web los manda de izquierda a derecha
            if look || new.right != old.right || item.rightBarButtonItems == nil { item.rightBarButtonItems = new.right.reversed().map(button) }
        }
        if let id = new.selected { select(id) }
        if new.visible != old.visible { setVisible(new.visible) }
    }

    /// Con una ventana de la web abierta las barras se apartan, pero su hueco se conserva: nada salta de sitio.
    private func setVisible(_ on: Bool) {
        guard let layer else { return }
        layer.isUserInteractionEnabled = on
        layer.accessibilityElementsHidden = !on
        if on { layer.isHidden = false }
        UIView.animate(withDuration: 0.18, delay: 0, options: [.beginFromCurrentState]) {
            layer.alpha = on ? 1 : 0
        } completion: { [weak self] _ in
            if self?.state.visible == false { layer.isHidden = true }
        }
    }

    // MARK: Pestañas

    private func buildTabs() {
        screens = state.tabs.map { tab in
            let root = EmptyScreen()
            root.onLayout = { [weak self] in self?.reportInsets() }
            let nav = UINavigationController(rootViewController: root)
            nav.view.backgroundColor = .clear
            // El fondo de la barra lo pone la web (se funde con el contenido); aquí solo los botones
            let look = UINavigationBarAppearance()
            look.configureWithTransparentBackground()
            nav.navigationBar.standardAppearance = look
            nav.navigationBar.scrollEdgeAppearance = look
            nav.navigationBar.compactAppearance = look
            nav.navigationBar.compactScrollEdgeAppearance = look
            return (tab.id, nav, root)
        }
        if #available(iOS 18.0, *) {
            tabs = zip(state.tabs, screens).map { tab, screen in
                if tab.id == Self.searchId {
                    let search = UISearchTab { _ in screen.nav }
                    search.title = tab.title
                    return search
                }
                return UITab(title: tab.title, image: UIImage(systemName: tab.symbol), identifier: tab.id) { _ in screen.nav }
            }
        } else {
            for (tab, screen) in zip(state.tabs, screens) {
                screen.nav.tabBarItem = UITabBarItem(title: tab.title, image: UIImage(systemName: tab.symbol), selectedImage: nil)
            }
            viewControllers = screens.map(\.nav)
        }
    }

    private func setBadge(_ value: String?, on id: String) {
        guard let index = screens.firstIndex(where: { $0.id == id }) else { return }
        if #available(iOS 18.0, *) {
            if tabs[index].badgeValue != value { tabs[index].badgeValue = value }
        } else {
            screens[index].nav.tabBarItem.badgeValue = value
        }
    }

    private func select(_ id: String) {
        guard let index = screens.firstIndex(where: { $0.id == id }) else { return }
        if #available(iOS 18.0, *) {
            if selectedTab !== tabs[index] { selectedTab = tabs[index] }
        } else if selectedIndex != index {
            selectedIndex = index
        }
    }

    /// «Buscar» no es una sección: la web lleva a Contactos y pone el cursor en el buscador.
    private func tapped(_ index: Int?) -> Bool {
        guard let index, screens.indices.contains(index) else { return false }
        let id = screens[index].id
        onEvent?("tab", ["id": id])
        return id != Self.searchId
    }

    @available(iOS 18.0, *)
    func tabBarController(_ controller: UITabBarController, shouldSelectTab tab: UITab) -> Bool {
        tapped(tabs.firstIndex { $0 === tab })
    }

    func tabBarController(_ controller: UITabBarController, shouldSelect viewController: UIViewController) -> Bool {
        if #available(iOS 18.0, *) { return true } // ya lo decide shouldSelectTab
        return tapped(screens.firstIndex { $0.nav === viewController })
    }

    // MARK: Botones de la barra superior

    private func button(_ item: BarItem) -> UIBarButtonItem {
        let result: UIBarButtonItem
        if let options = item.menu {
            let actions = options.map { option in
                UIAction(title: option.title, state: option.checked == true ? .on : .off) { [weak self] _ in
                    self?.onEvent?("item", ["id": item.id, "option": option.id])
                }
            }
            result = UIBarButtonItem(title: nil, image: icon(item), primaryAction: nil,
                                     menu: UIMenu(title: item.label, options: .singleSelection, children: actions))
        } else {
            let image = icon(item)
            result = UIBarButtonItem(primaryAction: UIAction(title: image == nil ? item.label : "", image: image) { [weak self] _ in
                self?.onEvent?("item", ["id": item.id])
            })
        }
        result.accessibilityLabel = item.label
        if #available(iOS 26.0, *) {
            if item.prominent == true {
                result.style = .prominent
                result.tintColor = UIColor(hex: state.accent)
            }
            if item.initials != nil { result.hidesSharedBackground = true }
        }
        if let address = item.image, avatars[address] == nil { loadAvatar(address, for: item, into: result) }
        return result
    }

    private func icon(_ item: BarItem) -> UIImage? {
        if let address = item.image, let photo = avatars[address] { return photo }
        if let initials = item.initials { return avatar(initials: initials) }
        return item.symbol.flatMap { UIImage(systemName: $0) }
    }

    private static let avatarSize = CGSize(width: 36, height: 36)

    private func avatar(initials: String) -> UIImage {
        let size = Self.avatarSize
        let fill = UIColor(hex: state.accent) ?? .systemIndigo
        return UIGraphicsImageRenderer(size: size).image { _ in
            fill.setFill()
            UIBezierPath(ovalIn: CGRect(origin: .zero, size: size)).fill()
            let text = NSAttributedString(string: initials, attributes: [.font: UIFont.systemFont(ofSize: 15, weight: .semibold), .foregroundColor: UIColor.white])
            let box = text.size()
            text.draw(at: CGPoint(x: (size.width - box.width) / 2, y: (size.height - box.height) / 2))
        }.withRenderingMode(.alwaysOriginal)
    }

    private func loadAvatar(_ address: String, for item: BarItem, into button: UIBarButtonItem) {
        guard let url = URL(string: address) else { return }
        URLSession.shared.dataTask(with: url) { [weak self, weak button] data, _, _ in
            guard let data, let photo = UIImage(data: data) else { return }
            let size = Self.avatarSize
            let round = UIGraphicsImageRenderer(size: size).image { _ in
                UIBezierPath(ovalIn: CGRect(origin: .zero, size: size)).addClip()
                let scale = max(size.width / photo.size.width, size.height / photo.size.height)
                let fitted = CGSize(width: photo.size.width * scale, height: photo.size.height * scale)
                photo.draw(in: CGRect(x: (size.width - fitted.width) / 2, y: (size.height - fitted.height) / 2, width: fitted.width, height: fitted.height))
            }.withRenderingMode(.alwaysOriginal)
            DispatchQueue.main.async {
                self?.avatars[address] = round
                button?.image = round
            }
        }.resume()
    }

    // MARK: Hueco que ocupan las barras

    private var visibleRoot: EmptyScreen? { screens.first { $0.root.viewIfLoaded?.window != nil }?.root }

    func insets() -> [String: Double] {
        guard let root = visibleRoot, let host = layer else { return lastInsets }
        let free = root.view.convert(root.view.safeAreaLayoutGuide.layoutFrame, to: host)
        guard free.height > 0 else { return lastInsets }
        return ["top": Double(free.minY.rounded()), "bottom": Double((host.bounds.height - free.maxY).rounded())]
    }

    private func reportInsets() {
        let now = insets()
        guard now != lastInsets else { return }
        lastInsets = now
        onEvent?("insets", now)
    }

    // MARK: Toques

    /// Verdadero si la vista tocada es contenido (o un contenedor vacío) y no un botón o una pestaña.
    func isBlank(_ hit: UIView, at point: CGPoint) -> Bool {
        if hit === view { return true }
        for screen in screens {
            guard let content = screen.root.viewIfLoaded else { continue }
            let bar = screen.nav.navigationBar
            if hit === bar || hit.isDescendant(of: content) || content.isDescendant(of: hit) || bar.isDescendant(of: hit) { return !hasButton(screen.root, at: point) }
            // Un contenedor interno de Apple ocupa toda la barra y recibe tanto los huecos como los botones
            if hit.isDescendant(of: bar) { return !hasButton(screen.root, at: point) }
        }
        return false
    }

    /// ¿Hay un botón de la barra superior en ese punto? (los huecos y el título son de la web: ahí van los 5 toques)
    private func hasButton(_ screen: UIViewController, at point: CGPoint) -> Bool {
        let items = (screen.navigationItem.leftBarButtonItems ?? []) + (screen.navigationItem.rightBarButtonItems ?? [])
        return items.contains { item in
            var frame: CGRect?
            if #available(iOS 17.0, *), let layer {
                frame = item.frame(in: layer)
            } else if let view = item.customView ?? (item.value(forKey: "view") as? UIView) {
                frame = view.convert(view.bounds, to: layer)
            }
            return frame?.insetBy(dx: -8, dy: -8).contains(point) ?? false
        }
    }
}

private extension UIColor {
    convenience init?(hex: String) {
        guard hex.count == 7, hex.hasPrefix("#"), let value = UInt32(hex.dropFirst(), radix: 16) else { return nil }
        self.init(red: CGFloat(value >> 16 & 255) / 255, green: CGFloat(value >> 8 & 255) / 255, blue: CGFloat(value & 255) / 255, alpha: 1)
    }
}
