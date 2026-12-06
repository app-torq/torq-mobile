# Security policy

## Reporting a vulnerability

Please report security issues in **torq mobile** privately through GitHub:
[Report a vulnerability](https://github.com/app-torq/torq-mobile/security/advisories/new). Don't open a public issue, pull request, or discussion for them.

If the vulnerability is in the **torq server or web app** rather than the mobile client, please report it in the main repository instead:
[Report a torq server vulnerability](https://github.com/app-torq/torq/security/advisories/new).

Include what you found, how to reproduce it (app version, OS version, device, steps), and what an attacker gains. Reports are answered as soon as possible, in English or German.

## Supported versions

Fixes go into the latest release only. Please update to the newest release before reporting.

## How fixes are published

A security fix ships in a release whose notes start with "Security fixes", together with a [GitHub security advisory](https://github.com/app-torq/torq-mobile/security/advisories) naming the affected versions. Reporters are credited in the advisory unless they prefer not to be.

## Scope

- **In scope:** the torq mobile app in this repository and the official signed APKs published on GitHub Releases (and mirrored to IzzyOnDroid).
- **Out of scope:** your torq server host, reverse proxy, TLS certificates, or local network configuration; the public demo's shared login (`demo` / `password123`) is deliberately public.
