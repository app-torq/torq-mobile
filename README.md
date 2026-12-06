<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/app-torq/torq/main/docs/assets/torq-logo-w-title-dark.svg">
  <img alt="torq" src="https://raw.githubusercontent.com/app-torq/torq/main/docs/assets/torq-logo-w-title-light.svg" width="280">
</picture>

**torq mobile: a native app for the self-hosted maintenance logbook.**

[![Status](https://img.shields.io/badge/status-in%20development-f59e0b)](#status)
[![Platform](https://img.shields.io/badge/Android-first-3DDC84?logo=android&logoColor=white)](#status)
[![iOS](https://img.shields.io/badge/iOS-planned-555?logo=apple&logoColor=white)](#ios-status)
[![License: MIT](https://img.shields.io/github/license/app-torq/torq-mobile)](LICENSE)

[torq server](https://github.com/app-torq/torq) · [Demo](https://demo.torq-app.tech) · [Use torq on your phone today](#use-torq-on-your-phone-today)

</div>

> [!NOTE]
> **In early development.** There is no installable release yet. Use the [torq web app](https://github.com/app-torq/torq) on your phone in the meantime — see below.

## Status

**Android comes first.** The app is built with React Native and Expo from a single cross-platform codebase and will be distributed for free on Android via **GitHub Releases** (auto-updatable with [Obtainium](https://obtainium.imranr.dev/)), **IzzyOnDroid**, and optionally **F-Droid** — no Google Play Store required.

### iOS status

Because the codebase is shared, iOS support is kept ready in parallel. However, distributing an iOS app outside the App Store (through [AltStore PAL](https://altstore.io) in the EU or as ad-hoc builds) requires a paid **Apple Developer Program membership of 99 USD per year** (free self-signing expires every 7 days). Once donations cover that fee, an iOS release can follow quickly from the same repository.

## What's planned

A native app for the things you do **at the car**, with greasy hands and patchy garage Wi-Fi:

- Logging a service with photos from the camera
- Updating the odometer
- Working through a repair project's parts checklist
- Reading the spec sheet offline (persisted cache)
- Local reminder notifications (no central push relay)

The app talks directly to your own self-hosted [torq server](https://github.com/app-torq/torq) over its REST API (`/api/v1`), with its API client generated from the server's [OpenAPI contract](https://github.com/app-torq/torq/blob/main/openapi.yaml). No analytics, no crash reporting services, no third-party tracking.

## Use torq on your phone today

Until v1.0.0 is ready, torq's web interface works as a progressive web app (PWA) on phones:

- **Android (Chrome):** open your torq address, tap **⋮** → **Add to Home screen** (or **Install app**).
- **iPhone / iPad (Safari):** open your torq address, tap **Share** → **Add to Home Screen**.

It opens in its own window and starts fast; your data stays on your server. The [install guide](https://docs.torq-app.tech) has the details.

You need a running [torq server](https://github.com/app-torq/torq#quick-start), or try the [demo](https://demo.torq-app.tech) first (user `demo`, password `password123`).

## License

[MIT](LICENSE)
