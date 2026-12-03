import { useEffect, useRef, useState } from 'react';
import { Navigation, Phone, WifiOff, AlertTriangle, Info } from 'lucide-react';
import { api } from './api.js';
import MapView from './MapView.jsx';
import Logo from './Logo.jsx';

const BADGE = { available: 'Available', dispatched: 'Dispatched', en_route: 'En route', on_scene: 'On scene', off_duty: 'Off duty' };
const STEPS = ['Dispatched', 'En route', 'On scene', 'Resolved'];
const LABEL = ['We’re on our way', 'We’ve arrived', 'Mark resolved'];
const REASONS = ['Too far', 'Equipment', 'Already on another call', 'Other'];
const STATUS = ['dispatched', 'en_route', 'on_scene'];
const QUEUEABLE = ['advance', 'giveBack', 'duty', 'ack'];
const DISPATCH_TEL = 'tel:+639000000000'; // demo number
const LOC = {
  off: ['Location is off', 'Dispatch can’t see where your team is. Turn on location in your phone settings.'],
  denied: ['Location is blocked', 'Allow location for this site in your browser settings.'],
  weak: ['Weak GPS signal', 'Your position may be off. Move to open sky if you can.']
};
const mmss = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

/** Applies a queued action to local state while offline (the server replays it later). */
function local(s, op) {
  const t = s.team, free = { ...s, alert: null, gone: false, step: 0, team: { ...t, status: 'available' } };
  if (op.name === 'advance') {
    if (!s.alert || s.gone) return s;
    return s.step < 2 ? { ...s, step: s.step + 1, team: { ...t, status: STATUS[s.step + 1] } } : free;
  }
  if (op.name === 'giveBack' || op.name === 'ack') return free;
  if (op.name === 'duty') return { ...s, team: { ...t, status: op.args[0] ? 'available' : 'off_duty' } };
  return s;
}

/** Real GPS only when VITE_REAL_GPS=1; otherwise the Demo toggle drives it. */
function useLocation(simOff) {
  const [real, setReal] = useState('ok');
  useEffect(() => {
    if (!import.meta.env.VITE_REAL_GPS || !navigator.geolocation) return;
    const id = navigator.geolocation.watchPosition(
      p => setReal(p.coords.accuracy > 100 ? 'weak' : 'ok'),
      e => setReal(e.code === 1 ? 'denied' : 'off'), { enableHighAccuracy: true, timeout: 15000 });
    return () => navigator.geolocation.clearWatch(id);
  }, []);
  return simOff ? 'off' : real;
}

const Head = ({ team, onMenu }) => (
  <header className="fhead">
    <div><button className="fhead__team" onClick={onMenu} aria-haspopup="dialog">
      <span className="fhead__name">{team.name}</span>
      <span className="fhead__meta">{team.members} members · {team.status === 'off_duty' ? 'Off duty' : 'On duty'}</span>
    </button></div>
    <span className="badge badge--team">{BADGE[team.status]}</span>
  </header>
);

const Banners = ({ offline, pending, loc, onLoc }) => (
  <>
    {offline && <div className="banner"><WifiOff className="ic" /><div><div className="banner__title">You’re offline</div>
      <div className="banner__body">Updates are saved on this phone and sync when the connection returns.{pending ? ` ${pending} waiting.` : ''}</div></div></div>}
    {loc !== 'ok' && <div className="banner"><AlertTriangle className="ic" /><div><div className="banner__title">{LOC[loc][0]}</div>
      <div className="banner__body">{LOC[loc][1]}</div>
      {loc !== 'weak' && <button className="btn btn--secondary" onClick={onLoc}>Turn on location</button>}</div></div>}
  </>
);

const Track = ({ s }) => (
  <ol className="track" aria-label="Progress">
    {STEPS.map((n, i) => (
      <li key={n} data-state={i < s ? 'done' : i === s ? 'now' : 'todo'} aria-current={i === s ? 'step' : undefined}>
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          {i <= s ? <circle className="t-fill" cx="6" cy="6" r="6" /> : <circle className="t-ring" cx="6" cy="6" r="5" />}
        </svg>{n}
      </li>))}
  </ol>
);

const Photo = ({ cls }) => (
  <svg className={cls} viewBox="0 0 48 48" role="img" aria-label="Photo from citizen" preserveAspectRatio="xMidYMid slice">
    <rect width="48" height="48" fill="var(--color-border)" /><path d="M8 38l10-13 8 8 6-6 8 11z" fill="var(--color-border-control)" /><circle cx="34" cy="14" r="5" fill="var(--color-surface)" />
  </svg>
);

function useEscape(onClose) {
  useEffect(() => { const k = e => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [onClose]);
}
function Sheet({ title, onClose, children }) {
  useEscape(onClose);
  return (
    <div className="overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="st">
        <div className="sheet__grab" />
        <div className="sheet__head"><h2 className="sheet__title" id="st">{title}</h2>
          <button className="icon-btn" aria-label="Close" autoFocus onClick={onClose}>✕</button></div>
        {children}
      </div>
    </div>
  );
}
function Viewer({ id, onClose }) {
  useEscape(onClose);
  return (
    <div className="viewer" role="dialog" aria-modal="true" aria-labelledby="vt" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="viewer__col">
        <div className="viewer__bar"><h2 className="sheet__title" id="vt">Photo from citizen</h2>
          <button className="icon-btn" aria-label="Close photo" autoFocus onClick={onClose}>✕</button></div>
        <Photo cls="viewer__img" /><p className="viewer__cap">Sent with {id}. Demo image.</p>
      </div>
    </div>
  );
}

const Choice = ({ title, sub, checked, onChange }) => (
  <label className="choice"><input type="checkbox" checked={checked} onChange={onChange} />
    <span className="choice__main"><span className="choice__title">{title}</span><span className="choice__sub">{sub}</span></span></label>
);

function Login({ onOk, say }) {
  const [email, setEmail] = useState('responder@lgu.example'), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [fp, setFp] = useState(false), [fe, setFe] = useState('');
  const valid = v => /^\S+@\S+\.\S+$/.test(v);
  const submit = async e => {
    e.preventDefault();
    if (!valid(email)) return setErr('Enter a valid email');
    setBusy(true); setErr('');
    try { onOk((await api.signin(email, 'demo')).email); } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  return (
    <div className="login">
      <Logo />
      <div className="login__intro"><h1 className="h1">Responder sign in</h1>
        <p className="text-body-strong">For LGU-DRRMO and barangay response teams. Citizens don’t need an account.</p></div>
      <form className="card login__card" onSubmit={submit} noValidate>
        {err && <div className="banner" role="alert"><div className="banner__body">{err}</div></div>}
        <div className="field"><label className="field__label" htmlFor="em">Email</label>
          <input className="input" id="em" type="email" value={email} onChange={e => setEmail(e.target.value)} /></div>
        <div className="field"><label className="field__label" htmlFor="pw">Password</label>
          <input className="input" id="pw" type="password" defaultValue="demo1234" /></div>
        <button className="btn btn--primary btn--lg btn--full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <div className="login__links"><button type="button" className="btn btn--link" onClick={() => { setFe(email); setFp(true); }}>Forgot password?</button></div>
      </form>
      <p className="login__note">Need access? Ask your system administrator to set up your account.</p>
      {fp && (
        <Sheet title="Reset password" onClose={() => setFp(false)}>
          <p className="text-secondary">Enter your work email. Your administrator will send a reset link. In this demo nothing is sent.</p>
          <div className="field"><label className="field__label" htmlFor="fe">Email</label>
            <input className="input" id="fe" type="email" value={fe} onChange={e => setFe(e.target.value)} /></div>
          <div className="btn-row">
            <button className="btn btn--secondary" onClick={() => setFp(false)}>Cancel</button>
            <button className="btn btn--primary" onClick={() => { if (!valid(fe)) return say('Enter a valid email'); setFp(false); say('Request sent. Check with your administrator.'); }}>Send request</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

function CantSheet({ id, onClose, onConfirm }) {
  const [r, setR] = useState('');
  return (
    <Sheet title="Can’t respond?" onClose={onClose}>
      <p className="text-secondary">{id} goes back to dispatch as Pending and your team becomes available.</p>
      <fieldset className="choices"><legend>Reason</legend>
        {REASONS.map(x => <label className="choice" key={x}><input type="radio" name="r" onChange={() => setR(x)} /><span className="choice__main"><span className="choice__title">{x}</span></span></label>)}
      </fieldset>
      <div className="btn-row"><button className="btn btn--secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn--primary" disabled={!r} onClick={() => onConfirm(r)}>Confirm</button></div>
    </Sheet>
  );
}
function ResolveSheet({ id, onClose, onConfirm }) {
  const [note, setNote] = useState('');
  return (
    <Sheet title={`Mark ${id} resolved?`} onClose={onClose}>
      <p className="text-secondary">Dispatch will see this alert as Resolved. This can’t be undone.</p>
      <div className="field"><label className="field__label" htmlFor="rn">Note for dispatch (optional)</label>
        <textarea className="input" id="rn" rows={3} maxLength={280} value={note} onChange={e => setNote(e.target.value)} /></div>
      <div className="btn-row"><button className="btn btn--secondary" onClick={onClose}>Cancel</button>
        <button className="btn btn--primary" onClick={() => onConfirm(note.trim())}>Mark resolved</button></div>
    </Sheet>
  );
}

export default function App() {
  const [user, setUser] = useState(() => sessionStorage.getItem('user'));
  const [st, setSt] = useState(null), [sheet, setSheet] = useState(null), [msg, setMsg] = useState('');
  const [simOff, setSimOff] = useState(false), [simLoc, setSimLoc] = useState(false), [net, setNet] = useState(navigator.onLine);
  const [q, setQ] = useState([]), [now, setNow] = useState(Date.now());
  const qRef = useRef(q), offRef = useRef(false), prevOff = useRef(false), lastMsg = useRef(null);
  qRef.current = q;
  const offline = simOff || !net; offRef.current = offline;
  const loc = useLocation(simLoc);
  const say = m => { setMsg(m); setTimeout(() => setMsg(''), 4500); };

  useEffect(() => { const f = () => setNet(navigator.onLine); addEventListener('online', f); addEventListener('offline', f); return () => { removeEventListener('online', f); removeEventListener('offline', f); }; }, []);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  // Real-time updates over SSE, with a slow poll as a safety net. Ignored while offline or syncing.
  useEffect(() => {
    if (!user) return;
    const apply = s => { if (!qRef.current.length && !offRef.current) setSt(s); };
    const poll = () => api.state().then(apply).catch(() => {});
    poll();
    const es = new EventSource('/api/events'); es.onmessage = e => apply(JSON.parse(e.data));
    const t = setInterval(poll, 10000);
    return () => { es.close(); clearInterval(t); };
  }, [user]);

  // Replay queued updates in order when the connection returns.
  useEffect(() => {
    if (prevOff.current && !offline && qRef.current.length) {
      const ops = qRef.current;
      (async () => {
        try {
          let s; for (const o of ops) s = await api[o.name](...o.args);
          setQ([]); s && setSt(s); say(`Back online. Synced in order: ${ops.map(o => o.label).join(', ')}.`);
        } catch (e) { say(e.message); }
      })();
    }
    prevOff.current = offline;
  }, [offline]);

  // Announce changes made by dispatch.
  const m = st?.alert?.msg || '';
  useEffect(() => { if (m && lastMsg.current !== null && m !== lastMsg.current) { say('Dispatch updated your assignment.'); navigator.vibrate?.(200); } lastMsg.current = m; }, [m]);
  useEffect(() => { if (st?.gone) { say('Dispatch cancelled your assignment.'); navigator.vibrate?.([200, 100, 200]); } }, [st?.gone]);

  const act = (name, args = [], ok, label) => async () => {
    if (offline && QUEUEABLE.includes(name)) {
      setQ(x => [...x, { name, args, label: label || name }]); setSt(s => local(s, { name, args })); setSheet(null);
      return say('Saved on this phone. It will sync when you’re back online.');
    }
    try { setSt(await api[name](...args)); setSheet(null); ok && say(ok); } catch (e) { say(e.message); }
  };
  const signIn = email => { sessionStorage.setItem('user', email); setUser(email); };
  const signOut = () => { sessionStorage.removeItem('user'); setUser(null); setSt(null); setSheet(null); setQ([]); };

  const a = st?.alert, step = st?.step ?? 0, blocked = loc === 'off' || loc === 'denied';
  const view = !user ? 'login' : !st ? 'load' : st.team.status === 'off_duty' ? 'off' : st.gone ? 'gone' : a ? 'assign' : 'standby';
  const menu = () => setSheet('menu');
  const bn = <Banners offline={offline} pending={q.length} loc={loc} onLoc={() => setSimLoc(false)} />;
  const call = (href, ok, children) => ok
    ? <a className="btn btn--secondary" href={href}>{children}</a>
    : <button className="btn btn--secondary" disabled>No phone number</button>;

  return (
    <div className="device">
      <div className="shell" inert={sheet ? '' : undefined}>
        <div className="proto-bar">
          <div className="proto-bar__tag"><span className="proto-bar__pill">{view.toUpperCase()}</span><span className="proto-bar__hint">Responder prototype</span></div>
          <button className="btn btn--secondary" onClick={() => setSheet('demo')} aria-haspopup="dialog">Demo</button>
        </div>
        <main className="screen view">
          {view === 'login' && <Login onOk={signIn} say={say} />}
          {view === 'load' && <p role="status">Loading…</p>}
          {view === 'standby' && (
            <div className="standby">
              <Head team={st.team} onMenu={menu} />{bn}
              <div className="standby__center"><h1 className="h1">Waiting for an assignment</h1>
                <p className="text-secondary">Stay ready. Dispatch will send new alerts here.</p></div>
              <div className="pinned">
                <div className="card">{blocked ? 'Dispatch can’t see your location.' : 'Dispatch can see your location.'}</div>
                <button className="btn btn--secondary btn--lg btn--full" onClick={() => setSheet('off')}>Go off duty</button>
                <div className="link-row"><a className="btn btn--link" href={DISPATCH_TEL}>Call dispatcher</a></div>
              </div>
            </div>
          )}
          {view === 'off' && (
            <div className="standby">
              <Head team={st.team} onMenu={menu} />{bn}
              <div className="standby__center"><h1 className="h1">You’re off duty</h1>
                <p className="text-secondary">Dispatch won’t send you alerts. Go on duty when you’re ready.</p></div>
              <div className="pinned"><button className="btn btn--primary btn--lg btn--full" disabled={blocked} onClick={act('duty', [true], 'You’re on duty.', 'on duty')}>Go on duty</button></div>
            </div>
          )}
          {view === 'gone' && (
            <>
              <Head team={st.team} onMenu={menu} />{bn}
              <section className="card" aria-label="Assignment withdrawn">
                <span className="badge badge--normal">Withdrawn</span>
                <h1 className="h1 h1--compact">Dispatch cancelled {a.id}</h1>
                <p className="note">{a.title} no longer needs your team. You’re available again.</p>
              </section>
              <div className="pinned"><button className="btn btn--primary btn--lg btn--full" onClick={act('ack', [], '', 'back to standby')}>Back to standby</button></div>
            </>
          )}
          {view === 'assign' && (
            <>
              <Head team={st.team} onMenu={menu} />{bn}
              <section className={`card assign-card${a.urgent ? ' card--critical' : ''}`} aria-label="Assignment">
                <div className="assign-card__top">
                  <span className={`badge ${a.urgent ? 'badge--urgent' : 'badge--normal'}`}>{step ? '' : 'New assignment · '}{a.urgent ? 'Urgent' : 'Normal'}</span>
                  <span className="assign-card__id mono">{a.id}</span>
                </div>
                <h1 className="h1 h1--compact">{a.title}</h1>
                {a.note && <p className="note">{a.note}</p>}
                {a.msg && <div className="dispatch-msg"><Info className="ic" /><div><strong>Message from dispatch</strong>{a.msg}</div></div>}
                {a.photo && <div className="photo-row"><Photo cls="photo-row__thumb" /><span className="photo-row__label">Photo from citizen</span>
                  <button className="btn btn--secondary" onClick={() => setSheet('photo')} aria-haspopup="dialog">View</button></div>}
                <div className="coords">{a.lat.toFixed(4)}° N, {a.lng.toFixed(4)}° E</div>
              </section>
              <MapView team={st.team} alert={a} />
              <section className="card status-card" aria-label="Progress">
                <div className="dist-row">
                  {step < 2 ? <><span><strong>{a.km} km</strong> away</span><span>ETA <strong>{a.eta} min</strong></span></> : <span><strong>You’re on scene</strong></span>}
                </div>
                <Track s={step} />
                <div className="meta">
                  <span>{q.length > 0 ? <><WifiOff className="ic" />Waiting to sync: {q.length}</> : 'Time since dispatch'}</span>
                  <span className="mono">{mmss(now - a.createdAt)}</span>
                </div>
              </section>
              <div className="pinned">
                <button className="btn btn--primary btn--lg btn--full"
                  onClick={step < 2 ? act('advance', [], step ? 'Dispatch notified: you’ve arrived.' : 'Dispatch notified: you’re on your way.', step ? 'arrived' : 'on our way') : () => setSheet('resolve')}>{LABEL[step]}</button>
                <div className="btn-row">
                  <a className="btn btn--secondary" target="_blank" rel="noopener" href={`https://www.google.com/maps/dir/?api=1&destination=${a.lat},${a.lng}`}><Navigation className="ic" />Navigate</a>
                  {call(DISPATCH_TEL, a.phone, <><Phone className="ic" />Call citizen</>)}
                </div>
                <div className="link-row"><a className="btn btn--link" href={DISPATCH_TEL}>Call dispatcher</a>
                  <button className="btn btn--link" onClick={() => setSheet('cant')}>Can’t respond</button></div>
              </div>
            </>
          )}
        </main>
      </div>

      {sheet === 'photo' && a && <Viewer id={a.id} onClose={() => setSheet(null)} />}
      {sheet === 'resolve' && a && <ResolveSheet id={a.id} onClose={() => setSheet(null)} onConfirm={n => act('advance', [n], `${a.id} resolved. Team is available.`, 'resolved')()} />}
      {sheet === 'cant' && a && <CantSheet id={a.id} onClose={() => setSheet(null)} onConfirm={r => act('giveBack', [r], `${a.id} returned to dispatch.`, 'returned to dispatch')()} />}
      {sheet === 'off' && (
        <Sheet title="Go off duty?" onClose={() => setSheet(null)}>
          <p className="text-secondary">Dispatch won’t send your team alerts until you go on duty again.</p>
          <div className="btn-row"><button className="btn btn--secondary" onClick={() => setSheet(null)}>Cancel</button>
            <button className="btn btn--primary" onClick={act('duty', [false], 'You’re off duty.', 'off duty')}>Go off duty</button></div>
        </Sheet>
      )}
      {sheet === 'menu' && st && (
        <Sheet title={st.team.name} onClose={() => setSheet(null)}>
          <dl className="kv"><dt>Signed in</dt><dd>{user}</dd><dt>Role</dt><dd>Field team</dd></dl>
          {a && <div className="banner"><div className="banner__body">Finish or hand back your assignment before signing out.</div></div>}
          <button className="btn btn--secondary btn--full" disabled={!!a} onClick={signOut}>Sign out</button>
        </Sheet>
      )}
      {sheet === 'demo' && (
        <Sheet title="Demo controls" onClose={() => setSheet(null)}>
          <div className="sheet__sec"><h3>Dispatcher simulation</h3>
            <button className="btn btn--critical btn--full" disabled={!user} onClick={act('assign', ['urgent'], 'New urgent assignment.')}>Send urgent assignment</button>
            <button className="btn btn--secondary btn--full" disabled={!user} onClick={act('assign', ['normal'], 'New assignment.')}>Send normal assignment (no photo, no phone)</button>
            <button className="btn btn--secondary btn--full" disabled={!user} onClick={act('update')}>Dispatch updates the note</button>
            <button className="btn btn--secondary btn--full" disabled={!user} onClick={act('withdraw')}>Dispatch withdraws the assignment</button>
          </div>
          <fieldset className="choices"><legend>Conditions</legend>
            <Choice title="Simulate offline" sub="Updates are saved and sync later" checked={simOff} onChange={e => setSimOff(e.target.checked)} />
            <Choice title="Simulate location off" sub="Shows a warning and blocks going on duty" checked={simLoc} onChange={e => setSimLoc(e.target.checked)} />
          </fieldset>
          <div className="sheet__sec"><h3>Demo accounts</h3>
            <div className="demo-acc"><span><code>responder@lgu.example</code> Active</span><span><code>invited@lgu.example</code> Invited</span><span><code>suspended@lgu.example</code> Suspended</span><span>Any password works.</span></div>
            <button className="btn btn--secondary btn--full" onClick={act('reset')}>Reset server data</button>
          </div>
        </Sheet>
      )}
      <div className="toasts" role="status" aria-live="polite">{msg && <div className="toast"><span className="toast__msg">{msg}</span></div>}</div>
    </div>
  );
}
