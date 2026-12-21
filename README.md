<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/app-torq/torq/main/docs/assets/torq-logo-w-title-dark.svg">
  <img alt="torq" src="https://raw.githubusercontent.com/app-torq/torq/main/docs/assets/torq-logo-w-title-light.svg" width="280">
</picture>

**torq mobile: a native garage companion for the self-hosted vehicle maintenance & DIY repair tracker.**

[![CI](https://github.com/app-torq/torq-mobile/actions/workflows/ci.yml/badge.svg)](https://github.com/app-torq/torq-mobile/actions/workflows/ci.yml)
[![Platform](https://img.shields.io/badge/Android-first-3DDC84?logo=android&logoColor=white)](#installation)
[![iOS](https://img.shields.io/badge/iOS-planned-555?logo=apple&logoColor=white)](#roadmap)
[![License: MIT](https://img.shields.io/github/license/app-torq/torq-mobile)](LICENSE)

[torq server](https://github.com/app-torq/torq) · [Documentation](https://docs.torq-app.tech) · [Demo](https://demo.torq-app.tech)

</div>

**torq mobile** puts the things a DIY mechanic does **at the car** — with greasy hands and patchy garage Wi-Fi — into a fast, dark-themed native app connected directly to your own self-hosted [torq server](https://github.com/app-torq/torq).

<p align="center">
  <img src="docs/screenshots/today.webp" alt="Today dashboard with overdue reminders and open repairs" width="24%">
  <img src="docs/screenshots/vehicle-overview.webp" alt="Vehicle overview with odometer, quick actions, and record links" width="24%">
  <img src="docs/screenshots/spec-sheet.webp" alt="Offline spec sheet with fluids, capacities, torque, and tyre pressures" width="24%">
  <img src="docs/screenshots/service-logbook.webp" alt="Service logbook with maintenance history and costs" width="24%">
</p>
<p align="center">
  <img src="docs/screenshots/repairs.webp" alt="Self-repair log with status filters and OBD2 fault codes" width="24%">
  <img src="docs/screenshots/accessories.webp" alt="Accessories list with fitment status, cost, and warranty" width="24%">
  <img src="docs/screenshots/side-menu.webp" alt="Side navigation menu with quick actions" width="24%">
  <img src="docs/screenshots/qr-scanner.webp" alt="Redesigned torq QR code scanner with viewfinder and flashlight toggle" width="24%">
</p>

> [!NOTE]
> **torq mobile follows [torq](https://github.com/app-torq/torq).** The app stores no data of its own beyond an offline read cache, your server URL, and your session token. Features that change torq's data model, server, or API belong in the [main torq repository](https://github.com/app-torq/torq/issues/new/choose).

## Features

- **Connect & sign in:** connects to any torq server (`v1.1.0` or newer; contract pinned to `v1.36.0` / API level 38) over HTTPS (or local-network HTTP on LAN), with bearer token auth in Android Keystore / iOS Keychain, passkeys, QR code pairing, MFA (TOTP & recovery codes), first-boot setup, and a one-tap [demo](https://demo.torq-app.tech) shortcut.
- **Today dashboard:** due soon & overdue reminders, open repair projects, and quick access to your vehicles.
- **Vehicles, odometer & hour meters:** update odometer readings (`km` / `mi` per vehicle) and hour meters with the server's decrease and large-jump confirmations.
- **Offline spec sheet:** fluids, capacities, wheel lug torque, tyre pressures, service parts, motorcycle specs, and custom entries with photos and source links — converted to your preferred units and readable offline from a persisted cache.
- **Service logbook:** browse history, log new services with searchable category selection, brand, spec, unit-aware quantities, part numbers, costs, notes, and camera/library photo uploads.
- **Self-repair log:** filter projects by status, view and edit procedure notes and work logs, change status (including completion), work through the parts checklist (`needed → ordered → in stock → installed`), add parts, link tools, and attach photos.
- **Tyres, accessories, fuel, inspections & condition reports:** manage tyre sets and spare wheels, fitted/removed accessories, per-vehicle fuel fill-ups, periodic inspections, condition reports with an interactive damage map, reference library documents, and your tool inventory.
- **Vehicle history export:** export and share vehicle history as PDF, CSV, or JSON directly from the vehicle screen.
- **Torq QR code scanner:** scan printed torq vehicle and tool-inventory QR labels directly from the app to jump straight to that item (or open a public share link).
- **Local reminder notifications:** Android notification channels, contextual permission prompt, local scheduling for date-based reminders, and best-effort background refresh for km/hour reminders — **no FCM, no APNs, no central push relay**.
- **Privacy & FOSS:** talks only to your own torq server. No analytics, no crash reporting services, no Google Play Services, no Firebase, and no proprietary SDKs.
- **English, German & Catalan** throughout, respecting shared-garage roles and per-vehicle permissions (`x-torq-see`, `x-torq-permission`).

## Installation

**Android comes first.** Signed APKs are distributed for free with no Google Play Store required:

- **GitHub Releases:** download `torq-vX.Y.Z.apk` (with `SHA256SUMS.txt`) from [Releases](https://github.com/app-torq/torq-mobile/releases), or track updates automatically with [Obtainium](https://obtainium.imranr.dev/).
- **Build from source:** want to compile and sign your own APK locally? See [docs/building.md](docs/building.md).

You need a running [torq server](https://github.com/app-torq/torq#quick-start) (`v1.1.0` or newer), or try the public [demo](https://demo.torq-app.tech) (`demo` / `password123`).

## Roadmap

### Distribution

- **GitHub Releases & Obtainium (available now):** signed Android APKs with SHA-256 checksums published on every release.
- **Google Play Store (planned):** planned for easier discovery and automatic updates alongside GitHub Releases and Obtainium — no fixed release date yet.
- **IzzyOnDroid & F-Droid (in progress):** the codebase is 100% FOSS (zero Google Play Services, Firebase, or proprietary SDKs) and ships with Fastlane metadata, ready for IzzyOnDroid and official F-Droid inclusion.
- **iOS (kept ready):** built from the same React Native + Expo codebase and maintained in parallel. Distributing an iOS app outside the App Store (e.g. via [AltStore PAL](https://altstore.io) in the EU) requires a paid **Apple Developer Program membership (99 USD/year)**. Once donations cover that fee, an iOS release can follow from this same repository.

### Upcoming capabilities

- **Offline write queue:** log services, odometer updates, and repair edits while offline and sync automatically when the server is reachable again.
- **Multiple servers:** switch between multiple torq instances without signing out.
- **Home screen widgets:** see your next due reminders directly on the home screen.
- **In-app vehicle & reminder management:** create and edit vehicles and reminder interval definitions directly from the app.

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
