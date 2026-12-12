# Mediaskop Telegram Mini App — agent notes

- Frontend: Vite React in `src/`. Talks to backend via `Telegram.WebApp.Serverless.call` (`src/lib/api.js`).
- Without Telegram, `src/lib/mockApi.js` emulates endpoints for local `npm run dev`.
- Backend: only files under `tgcloud/{schema.js,lib,handlers,endpoints,tasks}` deploy. No npm imports in serverless runtime — only `sdk` / `sdk/db`.
- Endpoints are flat: one file = one RPC name.
- Secrets (bot token) go in `kv`, never returned to the Mini App.
- Deploy: `npm run build && npx tgcloud push && npx tgcloud migrate`.
- Brand asset: `src/assets/brand/mediascope-logo.png`.
