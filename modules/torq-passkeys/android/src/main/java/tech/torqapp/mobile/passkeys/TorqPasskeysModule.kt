package tech.torqapp.mobile.passkeys

import android.os.Build
import androidx.credentials.CreatePublicKeyCredentialRequest
import androidx.credentials.CreatePublicKeyCredentialResponse
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetPublicKeyCredentialOption
import androidx.credentials.PublicKeyCredential
import androidx.credentials.exceptions.CreateCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.NoCredentialException
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

class TorqPasskeysModule : Module() {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

  override fun definition() = ModuleDefinition {
    Name("TorqPasskeys")

    Constant("isSupported") {
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE
    }

    OnDestroy {
      scope.cancel()
    }

    AsyncFunction("getPasskey") { requestJson: String, promise: Promise ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        promise.reject("ERR_PASSKEY_UNSUPPORTED", "Passkeys require Android 14 or newer.", null)
        return@AsyncFunction
      }
      val activity = appContext.currentActivity
      if (activity == null) {
        promise.reject("ERR_PASSKEY_FAILED", "No active activity.", null)
        return@AsyncFunction
      }

      val credentialManager = CredentialManager.create(activity)
      val option = GetPublicKeyCredentialOption(requestJson = requestJson)
      val request = GetCredentialRequest.Builder()
        .addCredentialOption(option)
        .build()

      scope.launch {
        try {
          val result = credentialManager.getCredential(
            context = activity,
            request = request,
          )
          val credential = result.credential
          if (credential is PublicKeyCredential) {
            promise.resolve(credential.authenticationResponseJson)
          } else {
            promise.reject("ERR_PASSKEY_FAILED", "Unexpected credential type.", null)
          }
        } catch (e: GetCredentialCancellationException) {
          promise.reject("ERR_PASSKEY_CANCELLED", e.message ?: "Passkey sign-in cancelled.", e)
        } catch (e: NoCredentialException) {
          promise.reject("ERR_PASSKEY_NO_CREDENTIAL", e.message ?: "No passkeys found.", e)
        } catch (e: Exception) {
          promise.reject("ERR_PASSKEY_FAILED", e.message ?: "Passkey sign-in failed.", e)
        }
      }
    }

    AsyncFunction("createPasskey") { requestJson: String, promise: Promise ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        promise.reject("ERR_PASSKEY_UNSUPPORTED", "Passkeys require Android 14 or newer.", null)
        return@AsyncFunction
      }
      val activity = appContext.currentActivity
      if (activity == null) {
        promise.reject("ERR_PASSKEY_FAILED", "No active activity.", null)
        return@AsyncFunction
      }

      val credentialManager = CredentialManager.create(activity)
      val request = CreatePublicKeyCredentialRequest(requestJson = requestJson)

      scope.launch {
        try {
          val result = credentialManager.createCredential(
            context = activity,
            request = request,
          )
          if (result is CreatePublicKeyCredentialResponse) {
            promise.resolve(result.registrationResponseJson)
          } else {
            promise.reject("ERR_PASSKEY_FAILED", "Unexpected registration response.", null)
          }
        } catch (e: CreateCredentialCancellationException) {
          promise.reject("ERR_PASSKEY_CANCELLED", e.message ?: "Passkey creation cancelled.", e)
        } catch (e: Exception) {
          promise.reject("ERR_PASSKEY_FAILED", e.message ?: "Passkey creation failed.", e)
        }
      }
    }
  }
}
