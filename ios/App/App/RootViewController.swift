import Capacitor
import UIKit

final class AppBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(SessionStoragePlugin())
        // Deslizar da borda esquerda volta de tela, como no Safari.
        webView?.allowsBackForwardNavigationGestures = true
    }
}

/// Mantém o WebView dentro da área segura e acima do teclado, como no app Android.
/// Assim as telas não precisam de CSS próprio para o notch nem para a barra inferior.
final class RootViewController: UIViewController {
    private let content = AppBridgeViewController()

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        // #12151B, o mesmo fundo de capacitor.config.ts.
        view.backgroundColor = UIColor(red: 18 / 255, green: 21 / 255, blue: 27 / 255, alpha: 1)

        addChild(content)
        content.view.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(content.view)

        let safeArea = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            content.view.topAnchor.constraint(equalTo: safeArea.topAnchor),
            content.view.leadingAnchor.constraint(equalTo: safeArea.leadingAnchor),
            content.view.trailingAnchor.constraint(equalTo: safeArea.trailingAnchor),
            // Com o teclado fechado, esta guia coincide com a base da área segura.
            content.view.bottomAnchor.constraint(equalTo: view.keyboardLayoutGuide.topAnchor)
        ])
        content.didMove(toParent: self)
    }
}
