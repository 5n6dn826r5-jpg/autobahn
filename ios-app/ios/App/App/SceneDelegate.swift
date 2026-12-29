import UIKit
import Capacitor

// Startet das Fenster der App. Mit Xcode 27 gebaute Apps müssen so starten („Scene Lifecycle“), sonst öffnen sie nicht.
// Auch die Rückkehr aus dem Login (de.highwayoverdose.game://login) kommt hier an und geht weiter an Capacitor.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {

    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        // Nur das Fenster auf dem iPhone selbst: Für Fernseher (AirPlay, Kabel) käme sonst ein zweites Spiel statt der Spiegelung.
        guard let windowScene = scene as? UIWindowScene, session.role == .windowApplication else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = CAPBridgeViewController()
        window?.makeKeyAndVisible()
        // Die Werbe-Erweiterung sucht das Fenster zuerst hier; mit Fernseher am iPhone fände sie sonst keins.
        (UIApplication.shared.delegate as? AppDelegate)?.window = window

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
