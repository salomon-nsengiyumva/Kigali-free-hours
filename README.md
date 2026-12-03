# Kigali Free Hours

Tell the app when you are free in Kigali, what you enjoy and your budget. It builds a realistic plan that gets you back on time, with maps, photos, estimated costs, call/WhatsApp booking requests, events, group voting, layover mode and a printable PDF. English, Français, Kinyarwanda.

## Run it on your computer
```
npm install
copy server\.env.example server\.env      (then edit server\.env, set ADMIN_PASSWORD)
npm run dev
```
Open http://localhost:5173 (the app) and http://localhost:5173/admin (owner page).
`npm test` runs all tests. To reload places from `server/data/places.json` into a fresh database, stop the server and delete `server/kfh.db`.

## Going public
See [LAUNCH.md](LAUNCH.md), [DEPLOY-RENDER.md](DEPLOY-RENDER.md) and [VERIFY-PLACES.md](VERIFY-PLACES.md) and [PITCH.md](PITCH.md).
