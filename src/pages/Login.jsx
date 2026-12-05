import { useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { friendly } from '../lib/utils.js';

export default function Login() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const google = async () => {
    setBusy(true); setErr('');
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } });
    if (error) { setErr(friendly(error)); setBusy(false); }
  };

  const magic = async e => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErr('Enter a valid email address.');
    setBusy(true); setErr(''); setMsg('');
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } });
    setBusy(false);
    if (error) setErr(friendly(error)); else setMsg('Check your email for the sign-in link.');
  };

  return (
    <div className="center-screen">
      <h2 style={{ color: 'var(--pr)', margin: 0 }}>Showrav Sir’s English Batch</h2>
      <p className="mu">Sign in to open your students, attendance, exams and fees.</p>
      <button className="b p" disabled={busy} onClick={google} style={{ minWidth: 240 }}>Continue with Google</button>
      <span className="mu">or</span>
      <form onSubmit={magic} style={{ display: 'grid', gap: 8, minWidth: 240 }}>
        <input type="email" placeholder="Email address" value={email} onChange={e => setEmail(e.target.value)} />
        <button className="b" disabled={busy} type="submit">Email me a sign-in link</button>
      </form>
      {msg && <span className="P">{msg}</span>}
      {err && <span className="err">{err}</span>}
    </div>
  );
}
