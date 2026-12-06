import { useEffect, useState } from 'react';
import { ModalHost } from './ui.jsx';
import { configured, supabase } from './lib/supabase.js';
import { DataProvider, useStore } from './store.jsx';
import { NavCtx, TABS } from './nav.js';
import { sha256 } from './lib/utils.js';
import Login from './pages/Login.jsx';
import Home from './pages/Home.jsx';
import Students from './pages/Students.jsx';
import Attendance from './pages/Attendance.jsx';
import Exams from './pages/Exams.jsx';
import Reports from './pages/Reports.jsx';
import Fees from './pages/Fees.jsx';
import Settings from './pages/Settings.jsx';

const PAGES = { home: Home, students: Students, attendance: Attendance, exams: Exams, reports: Reports, fees: Fees, settings: Settings };

export default function App() {
  const [session, setSession] = useState(undefined);

  useEffect(() => {
    if (!configured) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  if (!configured) {
    return (
      <main className="center-screen">
        <h3>Setup needed</h3>
        <p className="mu">
          Add <b>VITE_SUPABASE_URL</b> and <b>VITE_SUPABASE_ANON_KEY</b> to your environment variables
          (see README), then redeploy.
        </p>
      </main>
    );
  }
  if (session === undefined) return <div className="center-screen"><div className="spin" /><span className="mu">Loading…</span></div>;
  if (!session) return <Login />;
  return (
    <DataProvider user={session.user}>
      <Shell />
    </DataProvider>
  );
}

function Shell() {
  const { D, loading, loadError, reload, busy } = useStore();
  const [tab, setTab] = useState('home');
  const [sel, setSel] = useState({});
  const [unlocked, setUnlocked] = useState(false);
  const s = D.settings;

  useEffect(() => {
    const r = document.documentElement.style;
    r.setProperty('--g', s.color_present);
    r.setProperty('--r', s.color_absent);
    document.title = s.app_name;
  }, [s.color_present, s.color_absent, s.app_name]);

  const go = (k, selection = {}) => { setSel(selection); setTab(k); window.scrollTo(0, 0); };

  if (loading) return <div className="center-screen"><div className="spin" /><span className="mu">Loading your data…</span></div>;
  if (loadError) {
    return (
      <div className="center-screen">
        <p className="A">Could not load data</p>
        <p className="mu">{loadError}</p>
        <p className="mu">If this is a fresh project, make sure you ran supabase/schema.sql.</p>
        <button className="b p" onClick={reload}>Try again</button>
        <button className="b" onClick={() => supabase.auth.signOut()}>Sign out</button>
      </div>
    );
  }
  if (s.pin_hash && !unlocked) return <Lock hash={s.pin_hash} onOk={() => setUnlocked(true)} />;

  const Page = PAGES[tab];
  const today = new Date().toDateString();
  return (
    <NavCtx.Provider value={{ tab, go, sel }}>
      <header>
        <b>{s.app_name}</b>
        <div>{today}{s.teacher_name ? ' · Welcome, ' + s.teacher_name : ''}{busy ? ' · Saving…' : ''}</div>
      </header>
      <nav>
        {TABS.map(t => (
          <button key={t.k} className={t.k === tab ? 'on' : ''} style={{ '--c': t.color }} onClick={() => go(t.k)}>
            <i>{t.icon}</i>{t.label}
          </button>
        ))}
      </nav>
      <main><Page /></main>
      <ModalHost />
    </NavCtx.Provider>
  );
}

function Lock({ hash, onOk }) {
  const [pin, setPin] = useState('');
  const [bad, setBad] = useState(false);
  const submit = async e => {
    e.preventDefault();
    if ((await sha256(pin)) === hash) onOk(); else { setBad(true); setPin(''); }
  };
  return (
    <form className="center-screen" onSubmit={submit}>
      <h3>Enter PIN</h3>
      <input type="password" inputMode="numeric" autoFocus value={pin} onChange={e => { setPin(e.target.value); setBad(false); }} />
      {bad && <span className="err">Wrong PIN</span>}
      <button className="b p" type="submit">Unlock</button>
      <button type="button" className="b" onClick={() => supabase.auth.signOut()}>Forgot PIN? Sign out</button>
    </form>
  );
}
