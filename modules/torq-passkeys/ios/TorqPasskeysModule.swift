import AuthenticationServices
import ExpoModulesCore
import UIKit

private func base64UrlDecode(_ input: String) -> Data? {
  var base64 = input
    .replacingOccurrences(of: "-", with: "+")
    .replacingOccurrences(of: "_", with: "/")
  let remainder = base64.count % 4
  if remainder > 0 {
    base64 += String(repeating: "=", count: 4 - remainder)
  }
  return Data(base64Encoded: base64)
}

private func base64UrlEncode(_ data: Data) -> String {
  data.base64EncodedString()
    .replacingOccurrences(of: "+", with: "-")
    .replacingOccurrences(of: "/", with: "_")
    .replacingOccurrences(of: "=", with: "")
}

private final class PasskeyCoordinator: NSObject,
  ASAuthorizationControllerDelegate,
  ASAuthorizationControllerPresentationContextProviding
{
  private let promise: Promise
  private let onFinish: () -> Void

  init(promise: Promise, onFinish: @escaping () -> Void) {
    self.promise = promise
    self.onFinish = onFinish
  }

  func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
    let scene = UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .first { $0.activationState == .foregroundActive }
    return scene?.windows.first { $0.isKeyWindow } ?? ASPresentationAnchor()
  }

  func authorizationController(
    controller: ASAuthorizationController,
    didCompleteWithAuthorization authorization: ASAuthorization
  ) {
    defer { onFinish() }
    if let assertion = authorization.credential as? ASAuthorizationPlatformPublicKeyCredentialAssertion {
      var response: [String: Any] = [
        "clientDataJSON": base64UrlEncode(assertion.rawClientDataJSON),
        "authenticatorData": base64UrlEncode(assertion.rawAuthenticatorData),
        "signature": base64UrlEncode(assertion.signature),
      ]
      if let userID = assertion.userID, !userID.isEmpty {
        response["userHandle"] = base64UrlEncode(userID)
      }
      let payload: [String: Any] = [
        "id": base64UrlEncode(assertion.credentialID),
        "rawId": base64UrlEncode(assertion.credentialID),
        "type": "public-key",
        "response": response,
      ]
      resolveJson(payload)
      return
    }

    if let reg = authorization.credential as? ASAuthorizationPlatformPublicKeyCredentialRegistration {
      guard let attestationObject = reg.rawAttestationObject else {
        promise.reject("ERR_PASSKEY_FAILED", "Missing attestation object.")
        return
      }
      let payload: [String: Any] = [
        "id": base64UrlEncode(reg.credentialID),
        "rawId": base64UrlEncode(reg.credentialID),
        "type": "public-key",
        "response": [
          "clientDataJSON": base64UrlEncode(reg.rawClientDataJSON),
          "attestationObject": base64UrlEncode(attestationObject),
        ],
      ]
      resolveJson(payload)
      return
    }

    promise.reject("ERR_PASSKEY_FAILED", "Unexpected authorization credential.")
  }

  func authorizationController(
    controller: ASAuthorizationController,
    didCompleteWithError error: Error
  ) {
    defer { onFinish() }
    let nsError = error as NSError
    if nsError.domain == ASAuthorizationError.errorDomain,
       nsError.code == ASAuthorizationError.canceled.rawValue {
      promise.reject("ERR_PASSKEY_CANCELLED", error.localizedDescription)
    } else {
      promise.reject("ERR_PASSKEY_FAILED", error.localizedDescription)
    }
  }

  private func resolveJson(_ dict: [String: Any]) {
    guard let data = try? JSONSerialization.data(withJSONObject: dict),
          let text = String(data: data, encoding: .utf8) else {
      promise.reject("ERR_PASSKEY_FAILED", "Failed to encode passkey response.")
      return
    }
    promise.resolve(text)
  }
}

public class TorqPasskeysModule: Module {
  private var activeCoordinator: PasskeyCoordinator?

  public func definition() -> ModuleDefinition {
    Name("TorqPasskeys")

    Constant("isSupported") {
      true
    }

    AsyncFunction("getPasskey") { (requestJson: String, promise: Promise) in
      guard let data = requestJson.data(using: .utf8),
            let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
            let rpId = obj["rpId"] as? String,
            let challengeStr = obj["challenge"] as? String,
            let challenge = base64UrlDecode(challengeStr) else {
        promise.reject("ERR_PASSKEY_FAILED", "Invalid passkey request options.")
        return
      }

      let provider = ASAuthorizationPlatformPublicKeyCredentialProvider(relyingPartyIdentifier: rpId)
      let request = provider.createCredentialAssertionRequest(challenge: challenge)
      if let allow = obj["allowCredentials"] as? [[String: Any]] {
        request.allowedCredentials = allow.compactMap { item in
          guard let idStr = item["id"] as? String, let idData = base64UrlDecode(idStr) else {
            return nil
          }
          return ASAuthorizationPlatformPublicKeyCredentialDescriptor(credentialID: idData)
        }
      }

      DispatchQueue.main.async {
        let coordinator = PasskeyCoordinator(promise: promise) { [weak self] in
          self?.activeCoordinator = nil
        }
        self.activeCoordinator = coordinator
        let controller = ASAuthorizationController(authorizationRequests: [request])
        controller.delegate = coordinator
        controller.presentationContextProvider = coordinator
        controller.performRequests()
      }
    }

    AsyncFunction("createPasskey") { (requestJson: String, promise: Promise) in
      guard let data = requestJson.data(using: .utf8),
            let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
            let rp = obj["rp"] as? [String: Any],
            let rpId = rp["id"] as? String,
            let user = obj["user"] as? [String: Any],
            let userName = user["name"] as? String,
            let userIdStr = user["id"] as? String,
            let userId = base64UrlDecode(userIdStr),
            let challengeStr = obj["challenge"] as? String,
            let challenge = base64UrlDecode(challengeStr) else {
        promise.reject("ERR_PASSKEY_FAILED", "Invalid passkey creation options.")
        return
      }

      let provider = ASAuthorizationPlatformPublicKeyCredentialProvider(relyingPartyIdentifier: rpId)
      let request = provider.createCredentialRegistrationRequest(
        challenge: challenge,
        name: userName,
        userID: userId
      )

      DispatchQueue.main.async {
        let coordinator = PasskeyCoordinator(promise: promise) { [weak self] in
          self?.activeCoordinator = nil
        }
        self.activeCoordinator = coordinator
        let controller = ASAuthorizationController(authorizationRequests: [request])
        controller.delegate = coordinator
        controller.presentationContextProvider = coordinator
        controller.performRequests()
      }
    }
  }
}
