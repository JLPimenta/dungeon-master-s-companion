import Capacitor
import Foundation
import Security

/// Guarda o token da sessão no Keychain, só neste aparelho: ele não vai para backup.
@objc(SessionStoragePlugin)
public class SessionStoragePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SessionStoragePlugin"
    public let jsName = "SessionStorage"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clear", returnType: CAPPluginReturnPromise)
    ]

    private static let installedKey = "SessionStorageInstalled"

    private var query: [String: Any] {
        [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: "grimorio.session",
            kSecAttrAccount as String: "token"
        ]
    }

    /// O Keychain sobrevive à desinstalação. Numa instalação nova, a sessão antiga sai.
    override public func load() {
        let defaults = UserDefaults.standard
        guard !defaults.bool(forKey: Self.installedKey) else { return }
        let status = SecItemDelete(query as CFDictionary)
        if status == errSecSuccess || status == errSecItemNotFound {
            defaults.set(true, forKey: Self.installedKey)
        }
    }

    @objc func get(_ call: CAPPluginCall) {
        var search = query
        search[kSecReturnData as String] = true
        search[kSecMatchLimit as String] = kSecMatchLimitOne

        var item: CFTypeRef?
        let status = SecItemCopyMatching(search as CFDictionary, &item)
        if status == errSecItemNotFound {
            call.resolve([:])
        } else if status == errSecSuccess, let data = item as? Data, let token = String(data: data, encoding: .utf8) {
            call.resolve(["token": token])
        } else {
            call.reject("Não foi possível ler a sessão.", String(status))
        }
    }

    @objc func set(_ call: CAPPluginCall) {
        guard let token = call.getString("token"), !token.isEmpty else {
            call.reject("Token ausente.")
            return
        }
        SecItemDelete(query as CFDictionary)
        var item = query
        item[kSecValueData as String] = Data(token.utf8)
        item[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly

        let status = SecItemAdd(item as CFDictionary, nil)
        if status == errSecSuccess {
            call.resolve()
        } else {
            call.reject("Não foi possível guardar a sessão.", String(status))
        }
    }

    @objc func clear(_ call: CAPPluginCall) {
        let status = SecItemDelete(query as CFDictionary)
        if status == errSecSuccess || status == errSecItemNotFound {
            call.resolve()
        } else {
            call.reject("Não foi possível apagar a sessão.", String(status))
        }
    }
}
