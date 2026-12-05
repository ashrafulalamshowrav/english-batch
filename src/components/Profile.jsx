import { useStore } from '../store.jsx';
import { useUI } from '../ui.jsx';
import { attStat, examStat, paid } from '../lib/calc.js';
import { thisMonth } from '../lib/utils.js';
import ContactButtons from './ContactButtons.jsx';
import StudentForm from './StudentForm.jsx';

function feeMonths(D, s) {
  const now = thisMonth();
  let [y, m] = (s.admission_date || now).slice(0, 7).split('-').map(Number);
  const out = [];
  while (`${y}-${String(m).padStart(2, '0')}` <= now && out.length < 120) {
    const k = `${y}-${String(m).padStart(2, '0')}`;
    out.push([k, paid(D, s.id, k)]);
    m++; if (m > 12) { m = 1; y++; }
  }
  return out.reverse().slice(0, 24);
}

export default function Profile({ id }) {
  const { D, deleteStudent } = useStore();
  const ui = useUI();
  const s = D.students.find(x => x.id === id);
  if (!s) return null;
  const a = attStat(D, id), e = examStat(D, id);

  const months = {};
  D.attDays.forEach(r => { const v = r.marks[id]; if (v) { const k = r.date.slice(0, 7); (months[k] ??= [0, 0])[v === 'P' ? 0 : 1]++; } });
  const hist = [
    ...D.attDays.filter(r => r.marks[id]).map(r => [r.date, `Attendance ${r.marks[id] === 'P' ? 'Present' : 'Absent'} (${r.batch})`]),
    ...D.exams.filter(x => x.marks[id] !== undefined).map(x => { const m = x.marks[id]; return [x.exam_date, `${x.name}: ${m.taken ? m.v + '/' + x.total_marks : 'Not taken'}`]; })
  ].sort((p, q) => q[0].localeCompare(p[0]));
  const pcts = D.exams.map(x => (x.marks[id]?.taken ? (x.marks[id].v / x.total_marks) * 100 : null)).filter(v => v !== null);

  const del = () => ui.ask(`Delete ${s.name} (${s.code}) permanently?\nTheir attendance, exam marks and fee records are removed too.`,
    async () => { if (await deleteStudent(id)) ui.close(); }, '🗑 Delete');

  return (
    <div>
      <h3>{s.name} <span className="mu">{s.code}</span></h3>
      <p>{s.institution} · {s.class} · {s.batch}<br />WA {s.whatsapp || '-'} · Guardian {s.guardian || '-'}<br />Admitted {s.admission_date} · {s.status}</p>
      {s.note && <p>📌 {s.note}</p>}
      <ContactButtons s={s} />
      <div className="g">
        <div className="s"><b>{a.pc ?? '-'}%</b><span>Attendance ({a.p}P/{a.a}A)</span></div>
        <div className="s"><b>{e.taken}/{e.ex}</b><span>Exams taken</span></div>
        <div className="s"><b>{e.avg ?? '-'}%</b><span>Avg marks</span></div>
        <div className="s"><b>{pcts.length ? Math.round(Math.max(...pcts)) : '-'}%</b><span>Highest</span></div>
      </div>
      <h3>Monthly attendance</h3>
      {Object.keys(months).sort().map(k => <div className="li" key={k}><span>{k}</span><span>{months[k][0]}P / {months[k][1]}A</span></div>)}
      {!Object.keys(months).length && <p className="mu">None.</p>}
      <h3>Fees</h3>
      {feeMonths(D, s).map(([k, r]) => <div className="li" key={k}><span>{k}</span><span className={r ? 'P' : 'A'}>{r ? `Paid ৳${r.amt}` : 'Due'}</span></div>)}
      <h3>History</h3>
      {hist.slice(0, 60).map((h, i) => <div className="li" key={i}><span>{h[1]}</span><span className="mu">{h[0]}</span></div>)}
      {!hist.length && <p className="mu">None.</p>}
      <div className="row">
        <button className="b p" onClick={() => ui.open(<StudentForm id={id} />)}>Edit</button>
        <button className="b d" onClick={del}>🗑 Delete</button>
        <button className="b" onClick={ui.close}>Close</button>
      </div>
    </div>
  );
}
