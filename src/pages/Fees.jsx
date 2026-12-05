import { useState } from 'react';
import { useStore } from '../store.jsx';
import { useUI } from '../ui.jsx';
import { dueList, feeList, feeOf, paid } from '../lib/calc.js';
import { thisMonth, waLink } from '../lib/utils.js';
import { TextOut } from '../components/modals.jsx';

function Row({ s, month }) {
  const { D, setPayment } = useStore();
  const ui = useUI();
  const r = paid(D, s.id, month);
  const [amt, setAmt] = useState(String(r ? r.amt : feeOf(D, s)));
  const valid = () => { const v = Number(amt); if (amt === '' || !(v >= 0)) { ui.alert('Enter a valid amount.'); return null; } return v; };
  const toggle = () => { if (r) return setPayment(s.id, month, null); const v = valid(); if (v != null) setPayment(s.id, month, v); };
  const change = () => { if (!r) return; const v = valid(); if (v != null && v !== r.amt) setPayment(s.id, month, v); };
  return (
    <div className="li">
      <span>{s.name}<br /><span className="mu">{s.batch}</span></span>
      <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
        {!r && s.guardian && (
          <a href={waLink(s.guardian, `Assalamu alaikum. Monthly fee for ${s.name} (${month}) is due. Please pay at your earliest convenience.`)} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none', fontSize: 18 }}>💬</a>
        )}
        <input type="number" min="0" style={{ width: 80 }} value={amt} onChange={e => setAmt(e.target.value)} onBlur={change} />
        <button className="b" style={{ minWidth: 64, fontWeight: 700, color: r ? 'var(--g)' : 'var(--r)' }} onClick={toggle}>{r ? 'Paid' : 'Due'}</button>
      </span>
    </div>
  );
}

export default function Fees() {
  const { D } = useStore();
  const ui = useUI();
  const [month, setMonth] = useState(thisMonth());
  const [fb, setFb] = useState('');
  const [fs, setFs] = useState('');

  const base = feeList(D, month).filter(s => !fb || s.batch === fb);
  const pd = base.filter(s => paid(D, s.id, month));
  const du = base.filter(s => !paid(D, s.id, month));
  const collected = pd.reduce((a, s) => a + paid(D, s.id, month).amt, 0);
  const owed = du.reduce((a, s) => a + feeOf(D, s), 0);
  const list = (fs === 'Paid' ? pd : fs === 'Due' ? du : base).slice().sort((a, b) => a.name.localeCompare(b.name));

  const share = () => {
    const names = dueList(D, month).filter(s => !fb || s.batch === fb).map(s => `${s.name} - ${s.batch} - ${feeOf(D, s)}`);
    ui.open(<TextOut title={`Fee due ${month}`} text={`Fee due for ${month}: ${names.length}\n${names.join('\n') || 'None'}`} />);
  };

  return (
    <>
      <div className="row">
        <input type="month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} />
        <select value={fb} onChange={e => setFb(e.target.value)}><option value="">All batches</option>{D.batchNames.map(b => <option key={b}>{b}</option>)}</select>
        <select value={fs} onChange={e => setFs(e.target.value)}><option value="">All</option><option>Paid</option><option>Due</option></select>
      </div>
      <div className="g">
        <div className="s"><b className="P">{pd.length}</b><span>Paid</span></div>
        <div className="s"><b className="A">{du.length}</b><span>Due</span></div>
        <div className="s"><b>৳{collected}</b><span>Collected</span></div>
        <div className="s"><b>৳{owed}</b><span>Still due (at fee)</span></div>
      </div>
      <div className="row"><button className="b c3" onClick={share}>📋 Copy due list</button></div>
      {list.map(s => <Row key={s.id + month + (paid(D, s.id, month) ? 'p' : 'd')} s={s} month={month} />)}
      {!list.length && <p className="mu">No students for this month.</p>}
      <p className="mu">Tap Due to mark as Paid with the amount shown. Tap Paid to undo. Change the amount of a paid month directly. Set fees in Settings or per student.</p>
    </>
  );
}
