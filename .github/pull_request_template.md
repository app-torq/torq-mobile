<!--
Thanks for contributing! Please open or find an issue first for anything larger than a small fix,
so we can agree on the approach before you put time into it.
-->

## What and why

<!-- What changes for users, and why. Reference the issue: "Refs #123". -->

## How it was tested

<!-- Tests added or changed, and what you checked by hand (Android emulator/device, iOS simulator, offline mode, font scaling). -->

## Checklist

- [ ] `npm run typecheck`, `npm run lint`, and `npm test` pass
- [ ] `npm run api:check` and `npm run i18n:check` pass (every new user-facing string has English and German keys)
- [ ] `npx expo prebuild --platform android --no-install` succeeds (for native config / plugin / dependency changes)
- [ ] Interactive controls keep at least 48 dp touch targets and accessible labels (see `ACCESSIBILITY.md`)
- [ ] Screenshots attached for visible UI changes
- [ ] User-noticeable changes have a docs PR in [torq-wiki](https://github.com/app-torq/torq-wiki), or don't need one
