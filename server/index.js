// Mock API: in-memory demo data only. No database. Resets when the server restarts.
import express from "express";
import cors from "cors";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
app.use(cors(), express.json());

// Real-time: every successful POST pushes the new state to all connected clients (Server-Sent Events).
const clients = new Set();
const emit = () =>
  clients.forEach((c) => c.write(`data: ${JSON.stringify(view())}\n\n`));
app.use((req, res, next) => {
  if (req.method === "POST") {
    const json = res.json.bind(res);
    res.json = (body) => {
      const out = json(body);
      if (res.statusCode < 400 && req.path !== "/api/signin") emit();
      return out;
    };
  }
  next();
});
app.get("/api/events", (req, res) => {
  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  res.flushHeaders();
  clients.add(res);
  req.on("close", () => clients.delete(res));
});

const ACCOUNTS = {
  "responder@lgu.example": "active",
  "invited@lgu.example": "invited",
  "suspended@lgu.example": "suspended",
};
const BASE = { lat: 10.305, lng: 123.88 }; // team start (Cebu City demo area)
const SEED = {
  urgent: {
    id: "A-0142",
    urgent: true,
    title: "Medical help · 4 people",
    note: "Second floor, water rising.",
    lat: 10.3157,
    lng: 123.8854,
    photo: true,
    phone: true,
  },
  normal: {
    id: "A-0147",
    urgent: false,
    title: "Food & water · 9 people",
    note: "",
    lat: 10.3201,
    lng: 123.8902,
    photo: false,
    phone: false,
  },
};
const STATUS = ["dispatched", "en_route", "on_scene"];
const fresh = () => ({
  team: { name: "Team Bravo", members: 5, status: "available", ...BASE },
  alert: null,
  step: 0,
  gone: false,
});
let S = fresh();

const km = (a, b) => {
  // haversine, straight line
  const r = (x) => (x * Math.PI) / 180,
    dLa = r(b.lat - a.lat),
    dLo = r(b.lng - a.lng);
  const h =
    Math.sin(dLa / 2) ** 2 +
    Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLo / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
};
const view = () => {
  if (!S.alert) return { team: S.team, alert: null, step: 0 };
  const d = +km(S.team, S.alert).toFixed(1);
  return {
    team: S.team,
    step: S.step,
    gone: S.gone,
    alert: { ...S.alert, km: d, eta: Math.max(1, Math.round(d * 5)) },
  }; // spec: ETA = km x 5 min
};
const release = () => {
  S.alert = null;
  S.step = 0;
  S.gone = false;
  S.team = { ...S.team, status: "available", ...BASE };
};
const fail = (res, code, error) => res.status(code).json({ error });

app.post("/api/signin", (req, res) => {
  const s = ACCOUNTS[String(req.body.email || "").toLowerCase()];
  if (!s)
    return res
      .status(401)
      .json({ error: "Incorrect email or password.", code: "creds" });
  if (s !== "active")
    return res.status(403).json({
      error: "This account can’t sign in yet. Contact your administrator.",
      code: "blocked",
    });
  res.json({ email: req.body.email.toLowerCase() });
});
app.get("/api/state", (_q, res) => res.json(view()));
app.post("/api/advance", (req, res) => {
  // forward only
  if (req.body.note) console.log("Resolve note:", req.body.note);
  if (!S.alert || S.gone) return fail(res, 409, "No active assignment.");
  if (S.step < 2) {
    S.step++;
    const f = S.step === 1 ? 0.5 : 1;
    S.team = {
      ...S.team,
      status: STATUS[S.step],
      lat: BASE.lat + (S.alert.lat - BASE.lat) * f,
      lng: BASE.lng + (S.alert.lng - BASE.lng) * f,
    };
  } else release();
  res.json(view());
});
app.post("/api/return", (_q, res) => {
  if (!S.alert) return fail(res, 409, "No active assignment.");
  release();
  res.json(view());
});
app.post("/api/duty", (req, res) => {
  if (S.alert)
    return fail(res, 409, "Finish or hand back your assignment first.");
  S.team.status = req.body.on ? "available" : "off_duty";
  res.json(view());
});
app.post("/api/demo/assign", (req, res) => {
  const seed = SEED[req.body.kind];
  if (!seed) return fail(res, 400, "Unknown assignment type.");
  if (S.team.status === "off_duty") return fail(res, 409, "Team is off duty.");
  if (S.alert) return fail(res, 409, "Team already has an assignment.");
  S.alert = { ...seed, createdAt: Date.now() };
  S.step = 0;
  S.team.status = "dispatched";
  res.json(view());
});
app.post("/api/demo/withdraw", (_q, res) => {
  if (!S.alert || S.gone)
    return fail(res, 409, "No active assignment to withdraw.");
  S.gone = true;
  S.team = { ...S.team, status: "available", ...BASE };
  res.json(view());
});
app.post("/api/demo/update", (_q, res) => {
  if (!S.alert || S.gone)
    return fail(res, 409, "No active assignment to update.");
  S.alert = {
    ...S.alert,
    msg: "Use the east entrance. Water is rising on the ground floor.",
  };
  res.json(view());
});
app.post("/api/ack", (_q, res) => {
  release();
  res.json(view());
});
app.post("/api/demo/reset", (_q, res) => {
  S = fresh();
  res.json(view());
});

// Production: serve the built client (run `npm run build` first) from the same server.
const dist = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../client/dist",
);
app.use(express.static(dist));
app.get("*", (_q, res) => res.sendFile(path.join(dist, "index.html")));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () =>
  console.log(`Responder app on http://localhost:${PORT}`),
);
