# Maestro End-to-End Flows

These flows verify the core garage workflows against a running torq server (local `make dev` or `ghcr.io/app-torq/torq`).

## Running locally

1. Start a local torq server (e.g. `make dev` in `../torq`, reachable from the Android emulator at `http://10.0.2.2:8080`).
2. Build and install the app in the Android emulator or iOS simulator (`npx expo run:android` / `npx expo run:ios`).
3. Run the suite with [Maestro](https://maestro.mobile.dev/):

```bash
maestro test .maestro/ \
  -e SERVER_URL=http://10.0.2.2:8080 \
  -e TORQ_USER=demo \
  -e TORQ_PASSWORD=password123 \
  -e VEHICLE_NAME="BMW" \
  -e NEW_ODOMETER=125000
```
