# Building and signing torq mobile from source (Android)

You can build and sign your own release APK locally without an Expo/EAS account or Google Play Services.

> [!IMPORTANT]
> **Signing key note:** Android identifies apps by `applicationId` (`tech.torqapp.mobile`) **and** signing certificate. A self-signed APK cannot be installed as an in-place update over an official GitHub Release APK (or vice versa) — you must uninstall the other build first. Keep your own keystore safe if you want to upgrade your self-built APKs in place.

## Prerequisites

- **Node.js 22** (`npm`)
- **JDK 17** (e.g. Eclipse Temurin 17)
- **Android SDK** (`ANDROID_HOME` set, with `platform-tools`, `platforms;android-35` or current Expo target, and `build-tools` including `zipalign` and `apksigner`)

## 1. Install dependencies

```bash
git clone https://github.com/app-torq/torq-mobile.git
cd torq-mobile
npm ci
```

## 2. Create a release keystore (one-time)

Store the keystore **outside** the repository (never commit `*.jks` or `*.keystore` files):

```bash
mkdir -p ~/.config/torq-mobile
keytool -genkeypair -v \
  -storetype PKCS12 \
  -keystore ~/.config/torq-mobile/release.keystore \
  -alias torq \
  -keyalg RSA \
  -keysize 4096 \
  -validity 10000
```

Back up `~/.config/torq-mobile/release.keystore` and its password securely.

## 3. Generate the Android project and build the release APK

torq mobile uses Expo Continuous Native Generation (`android/` is generated on demand and git-ignored):

```bash
npx expo prebuild --platform android --clean
cd android
./gradlew assembleRelease
cd ..
```

The built release APK is written to `android/app/build/outputs/apk/release/app-release.apk`.

## 4. Align and sign the APK with your release keystore

By default, Expo's generated Gradle config signs `assembleRelease` with the debug key unless configured otherwise. Align and re-sign it with your own release keystore using the Android SDK `build-tools`:

```bash
BUILD_TOOLS="$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -n 1)"

"$BUILD_TOOLS/zipalign" -f -p 4 \
  android/app/build/outputs/apk/release/app-release.apk \
  torq-aligned.apk

"$BUILD_TOOLS/apksigner" sign \
  --ks ~/.config/torq-mobile/release.keystore \
  --ks-key-alias torq \
  --out torq-release.apk \
  torq-aligned.apk

rm -f torq-aligned.apk
```

Verify the signature and print the SHA-256 certificate fingerprint:

```bash
"$BUILD_TOOLS/apksigner" verify --verbose --print-certs torq-release.apk
```

## 5. Install on your Android device

With USB debugging enabled:

```bash
adb install torq-release.apk
```

Or copy `torq-release.apk` to your phone and open it to install.

## Clean up

`android/` and `*.apk` are git-ignored; you can remove them anytime:

```bash
rm -rf android torq-release.apk
```
