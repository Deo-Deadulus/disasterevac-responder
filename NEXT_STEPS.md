# Next steps

Written without network access: **never installed, built or run.** Start with section 0.

## 0. First run
1. `npm install`, then `npm run dev`. Fix any import or JSX error the first build reports.
2. Happy path: sign in, Demo > urgent assignment, on our way, arrived, mark resolved (with a note).
3. Edge states from the Demo sheet: normal assignment (no photo, no phone), update note, withdraw,
   simulate offline then advance twice then turn offline off (expect an in-order sync toast),
   simulate location off (banner shown, Go on duty disabled), Forgot password.
4. Open a second browser tab: both tabs should update together (server-sent events).
5. Map: tiles load, route follows roads. If OSRM is unreachable the route is a straight line.

## 1. Built
Login and forgot password, standby, off duty, assignment with live map and road route, forward-only
status, photo viewer, missing phone state, resolve note, Can't respond, withdrawn and updated
assignments, location-off and weak-GPS banners, offline queue with in-order replay, dispatched timer,
real-time updates over SSE, demo controls.

## 2. Still open
| Priority | Item | Notes |
|---|---|---|
| High | Real auth | Sign-in only checks an email list. Add sessions, password check, role guards |
| High | Persistence | State is one global object in memory. Use a database or Firebase, one record per team |
| High | Offline queue survives refresh | Store `q` in localStorage; handle a replay the server rejects (show which step failed) |
| Med | Distance and ETA from the road route | Server still uses straight-line km x 5 min; OSRM gives real distance and time |
| Med | Real photos | Upload and storage; the viewer shows a placeholder |
| Med | Announce wait-timer tier changes | Timer is visual only; add screen reader announcement at tier changes |
| Med | Focus return | Sheets autofocus Close but do not return focus to the trigger |
| Low | Copy file | Move strings to `src/copy/en.js` for Filipino and other languages |
| Low | Sound for urgent assignments | Optional, off by default |

## 3. Before real use
- Do not use the public OSRM demo server or tile.openstreetmap.org in production; use hosted services and keep keys in `.env`.
- Tests: vitest for forward-only status and the queue; Playwright for the happy path.
- Accessibility pass (spec section 12) and a real-phone test at 360, 390 and 430 px.
- Deploy: `npm run build`, serve `client/dist` from the Express server, put the API behind HTTPS.
