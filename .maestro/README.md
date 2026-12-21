# Maestro End-to-End Flows & Multi-Device Android Matrix

These flows verify the core garage workflows against a running torq server (local seeded server from `../torq` or `ghcr.io/app-torq/torq`).

## Device Test Matrix

Run the E2E suite and manual smoke checks across at least two distinct Android device profiles before shipping a release:

| Profile | AVD Name | Device | Display | API Level | Page Size | Purpose |
| --- | --- | --- | --- | --- | --- | --- |
| Baseline | `torq_pixel_8` | `pixel_8` | 1080×2400 @ 420 dpi | Android 15 (API 35) | 4 KB | Standard flagship baseline, edge-to-edge on API 35 |
| Flagship / 16 KB | `torq_pixel_10_pro` | `pixel_10_pro` | 1280×2856 @ 480 dpi | Android 16 (API 36.1) | 16 KB | Higher density/aspect ratio, strict API 36 edge-to-edge, 16 KB page-size runtime |

### Creating the AVDs

```bash
# Baseline: Pixel 8 (API 35, 4 KB)
sdkmanager "system-images;android-35;google_apis;arm64-v8a"
echo "no" | avdmanager create avd --force \
  --name torq_pixel_8 \
  --package "system-images;android-35;google_apis;arm64-v8a" \
  --device "pixel_8"

# Flagship / 16 KB: Pixel 10 Pro (API 36.1, 16 KB page size)
sdkmanager "system-images;android-36.1;google_apis_ps16k;arm64-v8a"
echo "no" | avdmanager create avd --force \
  --name torq_pixel_10_pro \
  --package "system-images;android-36.1;google_apis_ps16k;arm64-v8a" \
  --device "pixel_10_pro"
```

Verify the booted emulator's API level and memory page size:

```bash
adb shell getprop ro.build.version.sdk
adb shell getconf PAGESIZE   # 4096 on Pixel 8, 16384 on Pixel 10 Pro (ps16k)
```

## Running the Maestro Suite

1. Start a local seeded torq server (from `../torq`, reachable from the Android emulator at `http://10.0.2.2:8080`):

```bash
TMP_TORQ=$(mktemp -d /tmp/torq-e2e.XXXXXX)
(cd ../torq && go build -o "$TMP_TORQ/torq" ./cmd/torq)
TORQ_ENABLE_SEED=true TORQ_DATA_DIR="$TMP_TORQ/data" "$TMP_TORQ/torq" seed-demo
TORQ_DATA_DIR="$TMP_TORQ/data" TORQ_LOG_FORMAT=text "$TMP_TORQ/torq"
```

2. Build and install the app on the target emulator (either debug via `npx expo run:android` or a locally signed release APK as below).
3. Run the ordered suite (`.maestro/config.yaml` enforces `01` → `05`) with [Maestro](https://maestro.mobile.dev/):

```bash
maestro test .maestro/ \
  -e SERVER_URL=http://10.0.2.2:8080 \
  -e TORQ_USER=demo \
  -e TORQ_PASSWORD=password123 \
  -e VEHICLE_NAME="2006 Mercedes-Benz C 220 CDI" \
  -e NEW_ODOMETER=225600 \
  -e SERVICE_CATEGORY="engine oil"
```

> Note: Pass a `NEW_ODOMETER` slightly above the vehicle's current reading (the seeded C 220 CDI starts at `225,000 km`) so the odometer flow saves without triggering the unusually-large-jump confirmation dialog.

## Font Scale Spot-Check

Spot-check both small and large system font scales on at least one profile (checking Today, Vehicles, Drawer, and a form screen for clipping or overlapping badges):

```bash
# Large font scale (1.3x)
adb shell settings put system font_scale 1.3

# Small font scale (0.85x)
adb shell settings put system font_scale 0.85

# Reset to default
adb shell settings put system font_scale 1.0
```

## Edge-to-Edge & Cutout Manual Smoke Checklist

Verify on both device profiles with gesture navigation enabled:

- [ ] **QR scanner** (`ScanQrScreen` & `PairQrScreen`): close button and title clear status bar & camera cutout; viewfinder centered; hint text and flashlight button clear the bottom gesture bar.
- [ ] **Side drawer** (`NavigationDrawer`): header clears status bar & cutout; bottom quick actions clear the gesture navigation bar; swipe-to-close works cleanly.
- [ ] **Bottom tabs**: tab bar icons and labels clear the gesture navigation pill.
- [ ] **Modal forms & `SelectModal`**: modal header clears the status bar & cutout; bottom primary action buttons remain reachable above the gesture navigation bar and soft keyboard.

## Release APK (R8 & 16 KB Page-Size) Verification

```bash
npx expo prebuild --platform android --clean
(cd android && ./gradlew assembleRelease --no-daemon)

RAW_APK="android/app/build/outputs/apk/release/app-release-unsigned.apk"
BUILD_TOOLS="$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -n 1)"

# 1. Verify all arm64-v8a native libraries have >= 16 KB (0x4000) ELF LOAD alignment
TMP_SO=$(mktemp -d)
unzip -q "$RAW_APK" "lib/arm64-v8a/*.so" -d "$TMP_SO"
NDK_READELF="$(ls -d "$ANDROID_HOME"/ndk/*/toolchains/llvm/prebuilt/*/bin/llvm-readelf | sort -V | tail -n 1)"
for so in "$TMP_SO"/lib/arm64-v8a/*.so; do
  "$NDK_READELF" -l "$so" | awk -v f="$(basename "$so")" '/LOAD/ && $NF != "0x4000" && $NF != "0x10000" { print "UNALIGNED:", f, $NF }'
done
rm -rf "$TMP_SO"

# 2. Align uncompressed .so files to 16 KB pages and verify
"$BUILD_TOOLS/zipalign" -f -P 16 4 "$RAW_APK" /tmp/torq-release-aligned.apk
"$BUILD_TOOLS/zipalign" -c -P 16 4 /tmp/torq-release-aligned.apk

# 3. Sign with the local debug keystore for emulator testing (never commit) and install
"$BUILD_TOOLS/apksigner" sign \
  --ks android/app/debug.keystore \
  --ks-pass pass:android \
  --key-pass pass:android \
  --ks-key-alias androiddebugkey \
  --out /tmp/torq-release-test.apk \
  /tmp/torq-release-aligned.apk
adb install -r /tmp/torq-release-test.apk
```
