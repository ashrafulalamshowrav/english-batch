import { useEffect, useState } from 'react';
import { useStore } from '../store.jsx';
import { useUI } from '../ui.jsx';
import { useNav } from '../nav.js';
import { batchAtt } from '../lib/calc.js';
import { today, waLink } from '../lib/utils.js';
import { TextOut } from '../components/modals.jsx';

function Diary({ date, batch }) {
  const { D, setDiary } = useStore();
  const ui = useUI();
  const cur = D.diary[date + '|' + batch] || { topic: '', hw: '' };
  const [t, setT] = useState(cur.topic), [h, setH] = useState(cur.hw);
  useEffect(() => { setT(cur.topic); setH(cur.hw); }, [date, batch, cur.topic, cur.hw]);
  const save = () => { if (t.trim() !== cur.topic || h.trim() !== cur.hw) setDiary(date, batch, t.trim(), h.trim()); };

  const hist = () => {
    const ks = Object.keys(D.diary).filter(k => k.slice(k.indexOf('|') + 1) === batch).sort().reverse().slice(0, 40);
    ui.open(
      <div>
        <h3>Class diary · {batch}</h3>
        {ks.map(k => <div className="li" key={k}><span>{D.diary[k].topic || '-'}<br /><span className="mu">HW: {D.diary[k].hw || '-'}</span></span><span className="mu">{k.split('|')[0]}</span></div>)}
        {!ks.length && <p className="mu">No entries yet.</p>}
        <div className="row"><button className="b" onClick={ui.close}>Close</button></div>
      </div>
    );
  };
  return (
    <>
      <h3>📖 Class diary</h3>
      <input style={{ width: '100%', marginBottom: 6 }} placeholder="Topic taught today" value={t} onChange={e => setT(e.target.value)} onBlur={save} />
      <input style={{ width: '100%' }} placeholder="Homework given" value={h} onChange={e => setH(e.target.value)} onBlur={save} />
      <div className="row"><button className="b c5" onClick={hist}>🗂 Diary history</button></div>
    </>
  );
}

export default function Attendance() {
  const { D, setAttendance, markAll, clearAttendance } = useStore();
  const ui = useUI();
  const nav = useNav();
  const bs = D.batchNames;
  const [date, setDate] = useState(today());
  const [batch, setBatch] = useState(nav.sel.batch || bs[0] || '');
  const b = bs.includes(batch) ? batch : bs[0] || '';

  const rec = D.attDays.find(r => r.date === date && r.batch === b)?.marks || {};
  const list = D.students.filter(s => s.batch === b && (s.status === 'Active' || rec[s.id])).sort((x, y) => x.name.localeCompare(y.name));
  const active = list.filter(s => s.status === 'Active');
  const p = list.filter(s => rec[s.id] === 'P').length, a = list.filter(s => rec[s.id] === 'A').length;
  const all = batchAtt(D, b);
  const mo = date.slice(0, 7);
  const days = D.attDays.filter(r => r.batch === b && r.date.startsWith(mo)).map(r => r.date).sort();

  const absent = () => {
    const names = list.filter(s => rec[s.id] === 'A').map(s => s.name);
    ui.open(<TextOut title="Absent list" text={`Absent on ${date} (${b}): ${names.length}\n${names.join('\n') || 'None'}`} />);
  };

  return (
    <>
      <div className="row">
        <input type="date" value={date} onChange={e => e.target.value && setDate(e.target.value)} />
        <select value={b} onChange={e => setBatch(e.target.value)}>{bs.map(x => <option key={x}>{x}</option>)}</select>
      </div>
      <div className="g">
        <div className="s"><b>{active.length}</b><span>Active students</span></div>
        <div className="s"><b>{p}</b><span>Present</span></div>
        <div className="s"><b>{a}</b><span>Absent</span></div>
        <div className="s"><b>{all.pc}%</b><span>Batch attendance</span></div>
        <div className="s"><b>{all.cl}</b><span>Classes conducted</span></div>
      </div>
      <div className="row">
        <button className="b c2" onClick={() => markAll(date, b, active.map(s => s.id), 'P')}>Mark all Present</button>
        <button className="b c7" onClick={() => markAll(date, b, active.map(s => s.id), 'A')}>Mark all Absent</button>
        <button className="b d" onClick={() => ui.ask('Clear attendance for this date and batch?', () => clearAttendance(date, b), 'Clear')}>Clear day</button>
        <button className="b c4" onClick={absent}>📋 Copy absent list</button>
      </div>
      {b && <Diary date={date} batch={b} />}
      <h3>Students</h3>
      {list.map(s => (
        <div className="li" key={s.id}>
          <span>{s.name}<br /><span className="mu">{s.code}</span></span>
          <span className="pa">
            {rec[s.id] === 'A' && s.guardian && (
              <a href={waLink(s.guardian, `Assalamu alaikum. ${s.name} was absent from English class on ${date}.`)} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none', fontSize: 18 }}>💬</a>
            )}
            <button className={'P' + (rec[s.id] === 'P' ? ' on' : '')} onClick={() => setAttendance(date, b, s.id, rec[s.id] === 'P' ? null : 'P')}>P</button>
            <button className={'A' + (rec[s.id] === 'A' ? ' on' : '')} onClick={() => setAttendance(date, b, s.id, rec[s.id] === 'A' ? null : 'A')}>A</button>
          </span>
        </div>
      ))}
      {!list.length && <p className="mu">Add students with a batch first.</p>}
      <p className="mu">Changes save instantly. Unmarked students are not counted.</p>
      <h3>{mo} sheet</h3>
      <div className="w">
        <table>
          <thead><tr><th>Student</th>{days.map(d => <th key={d}>{d.slice(8)}</th>)}<th>P</th><th>A</th></tr></thead>
          <tbody>
            {D.students.filter(s => s.batch === b).map(s => {
              let P = 0, A = 0;
              const cells = days.map(d => { const v = D.attDays.find(r => r.date === d && r.batch === b)?.marks[s.id]; if (v === 'P') P++; if (v === 'A') A++; return <td key={d} className={v || 'U'}>{v || '·'}</td>; });
              return <tr key={s.id}><td>{s.name}</td>{cells}<td>{P}</td><td>{A}</td></tr>;
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
