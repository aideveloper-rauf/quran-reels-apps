# Mobile App (React Native + Expo — Phase 7 Foundation)

Consumes the **exact same `/api/v1` REST API** as the web application (`apps/web`).

## Setup
```bash
cd apps/mobile
npm install
npx expo start
```

Set `API_BASE_URL` in `src/api/client.ts` (or Expo `extra.apiBaseUrl`) to your deployed HTTPS API URL when testing on a physical device.
