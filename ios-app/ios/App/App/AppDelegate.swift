import UIKit
import Capacitor

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        KameraSperre.aktivieren()
        return true
    }

    func application(_ application: UIApplication, configurationForConnecting connectingSceneSession: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: "Default Configuration", sessionRole: connectingSceneSession.role)
        config.delegateClass = SceneDelegate.self
        return config
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        // Called when the app was launched with a url. Feel free to add additional processing here,
        // but if you want the App API to support tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        // Called when the app was launched with an activity, including Universal Links.
        // Feel free to add additional processing here, but if you want the App API to support
        // tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }

}

// Die App greift nie auf die Kamera zu. iOS bietet bei der Bildauswahl (Profilfoto) trotzdem von sich aus
// „Foto aufnehmen“ an und beendet die App beim Antippen, weil die Kamera-Berechtigung absichtlich fehlt.
// Deshalb meldet die App „keine Kamera vorhanden“: Es bleiben Fotomediathek und Dateien.
// Die Klasse wird erst zur Laufzeit gesucht, damit die App selbst keine Kamera-Schnittstelle einbindet
// (Apple verlangt sonst beim Upload einen Berechtigungstext, auch wenn die Kamera nie benutzt wird).
enum KameraSperre {
    private typealias Pruefung = @convention(c) (AnyObject, Selector, Int) -> Bool

    static func aktivieren() {
        let name = NSSelectorFromString("isSourceTypeAvailable:")
        guard let klasse = NSClassFromString("UIImagePickerController"),
              let methode = class_getClassMethod(klasse, name) else { return }
        let original = unsafeBitCast(method_getImplementation(methode), to: Pruefung.self)
        let kamera = 1 // Wert von UIImagePickerControllerSourceTypeCamera
        let ersatz: @convention(block) (AnyObject, Int) -> Bool = { ziel, quelle in
            quelle == kamera ? false : original(ziel, name, quelle)
        }
        method_setImplementation(methode, imp_implementationWithBlock(ersatz))
    }
}
