<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/app-torq/torq/main/docs/assets/torq-logo-w-title-dark.svg">
  <img alt="torq" src="https://raw.githubusercontent.com/app-torq/torq/main/docs/assets/torq-logo-w-title-light.svg" width="280">
</picture>

**torq mobile: a native garage companion for the self-hosted vehicle maintenance & DIY repair tracker.**

[![CI](https://github.com/app-torq/torq-mobile/actions/workflows/ci.yml/badge.svg)](https://github.com/app-torq/torq-mobile/actions/workflows/ci.yml)
[![Platform](https://img.shields.io/badge/Android-first-3DDC84?logo=android&logoColor=white)](#installation)
[![iOS](https://img.shields.io/badge/iOS-planned-555?logo=apple&logoColor=white)](#ios-status)
[![License: MIT](https://img.shields.io/github/license/app-torq/torq-mobile)](LICENSE)

[torq server](https://github.com/app-torq/torq) · [Documentation](https://docs.torq-app.tech) · [Demo](https://demo.torq-app.tech)

</div>

**torq mobile** puts the things a DIY mechanic does **at the car** — with greasy hands and patchy garage Wi-Fi — into a fast, dark-themed native app connected directly to your own self-hosted [torq server](https://github.com/app-torq/torq).

> [!NOTE]
> **torq mobile follows [torq](https://github.com/app-torq/torq).** The app stores no data of its own beyond an offline read cache, your server URL, and your session token. Features that change torq's data model, server, or API belong in the [main torq repository](https://github.com/app-torq/torq/issues/new/choose).

## Features

- **Connect & sign in:** connects to any torq server (`v1.1.0` or newer; contract pinned to `v1.25.0` / API level 24) over HTTPS (or local-network HTTP on LAN), with bearer token auth in Android Keystore / iOS Keychain, MFA (TOTP & recovery codes), first-boot setup, and a one-tap [demo](https://demo.torq-app.tech) shortcut.
- **Today dashboard:** due soon & overdue reminders, open repair projects, and quick access to your vehicles.
- **Vehicles, odometer & hour meters:** update odometer readings (`km` / `mi` per vehicle) and hour meters with the server's decrease and large-jump confirmations.
- **Offline spec sheet:** fluids, capacities, wheel lug torque, tyre pressures, service parts, motorcycle specs, and custom entries with photos and source links — converted to your preferred units and readable offline from a persisted cache.
- **Service logbook:** browse history, log new services with searchable category selection, brand, spec, unit-aware quantities, part numbers, costs, notes, and camera/library photo uploads.
- **Self-repair log:** filter projects by status, view and edit procedure notes, change status (including completion), work through the parts checklist (`needed → ordered → in stock → installed`), add parts, and attach photos.
- **Vehicle history export:** export and share vehicle history as PDF, CSV, or JSON directly from the vehicle screen.
- **Torq QR code scanner:** scan printed torq vehicle QR labels directly from the app to jump straight to that vehicle (or open a public share link).
- **Local reminder notifications:** Android notification channels, contextual permission prompt, local scheduling for date-based reminders, and best-effort background refresh for km/hour reminders — **no FCM, no APNs, no central push relay**.
- **Privacy & FOSS:** talks only to your own torq server. No analytics, no crash reporting services, no Google Play Services, no proprietary SDKs.
- **English & German** throughout, respecting shared-garage roles and per-vehicle permissions (`x-torq-see`, `x-torq-permission`).

## Installation

**Android comes first.** Signed APKs are distributed for free with no Google Play Store required:

- **GitHub Releases:** download `torq-vX.Y.Z.apk` (with `SHA256SUMS.txt`) from [Releases](https://github.com/app-torq/torq-mobile/releases), or track updates automatically with [Obtainium](https://obtainium.imranr.dev/).
- **IzzyOnDroid:** planned alongside `v1.0.0`.
- **Build from source:** want to compile and sign your own APK locally? See [docs/building.md](docs/building.md).

You need a running [torq server](https://github.com/app-torq/torq#quick-start) (`v1.1.0` or newer), or try the public [demo](https://demo.torq-app.tech) (`demo` / `password123`).

### iOS status

iOS is built from the same React Native + Expo codebase and kept ready in parallel. Distributing an iOS app outside the App Store (e.g. via [AltStore PAL](https://altstore.io) in the EU) requires a paid **Apple Developer Program membership (99 USD/year)**. Once donations cover that fee, an iOS release can follow from this same repository.

## Development

See [CONTRIBUTING.md](CONTRIBUTING.md) for prerequisites, architecture, conventions, and how to run locally:

```bash
npm ci
npx expo run:android      # Android emulator (host localhost:8080 is http://10.0.2.2:8080)
npx expo run:ios          # iOS simulator
npm run typecheck && npm run lint && npm test
npm run api:check && npm run i18n:check
```

End-to-end [Maestro](https://maestro.mobile.dev/) flows live in [`.maestro/`](.maestro/README.md).

## License

[MIT](LICENSE)
