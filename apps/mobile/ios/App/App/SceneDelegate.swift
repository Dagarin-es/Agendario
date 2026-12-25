import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = RootViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
        connectionOptions.urlContexts.forEach { Entrada.abrir($0.url) }
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        Entrada.recoger()
        Avisos.shared.pronto()
    }

    func sceneDidEnterBackground(_ scene: UIScene) {
        Avisos.shared.pedirRefresco()
        // Al salir, los widgets y los avisos se quedan con lo último que se ha cambiado
        var tiempo = UIBackgroundTaskIdentifier.invalid
        let vuelta = Task { @MainActor in
            await Avisos.shared.sincronizar()
            UIApplication.shared.endBackgroundTask(tiempo)
        }
        tiempo = UIApplication.shared.beginBackgroundTask { vuelta.cancel() }
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
        URLContexts.forEach { Entrada.abrir($0.url) }
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
