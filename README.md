# DisasterEvac · Responder (field team) app

React + Vite client, tiny Express mock API, Leaflet map on OpenStreetMap tiles.
All data is demo data held in server memory. There is no database.

## Run it
    npm install
    npm run dev        # client http://localhost:5173, API http://localhost:3001

Sign in with `responder@lgu.example` (any password). Open **Demo** and send an assignment.
`invited@lgu.example` and `suspended@lgu.example` show the "can't sign in yet" message.

Optional: set `VITE_REAL_GPS=1` in `client/.env` to use real GPS permission states.
Without it, use the Demo sheet to simulate location off or offline.

## Layout
    server/index.js        mock API, seed alerts, haversine distance, forward-only status
    client/src/api.js      the only module that talks to the server
    client/src/App.jsx     login, standby, assignment, off duty, sheets
    client/src/MapView.jsx react-leaflet map, custom markers, dashed route
    client/src/responder.css  design tokens and component styles from the handoff spec

## API
    POST /api/signin  GET /api/state  POST /api/advance  POST /api/return
    POST /api/duty    POST /api/ack     GET /api/events (server-sent events)
    POST /api/demo/assign {kind:'urgent'|'normal'}  /api/demo/update  /api/demo/withdraw  /api/demo/reset

Map tiles come from tile.openstreetmap.org. That is fine for a demo; use a hosted
tile provider before any real launch. See NEXT_STEPS.md for everything not built yet.
