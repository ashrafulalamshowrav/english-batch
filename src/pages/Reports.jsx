import { useState } from 'react';
import { useStore } from '../store.jsx';
import { attStat, batchAtt, examStat, examStats, paid, trend } from '../lib/calc.js';
import { download, round1, thisMonth, toCSV, weekStart } from '../lib/utils.js';

export default function Reports() {
  const { D } = useStore();
  const [month, setMonth] = useState(thisMonth());
  const [batch, setBatch] = useState('');
  const low = D.settings.low_attendance;

  const f = (d, b) => d.startsWith(month) && (!batch || b === batch);
  const recs = D.attDays.filter(r => f(r.date, r.batch));
  let P = 0, A = 0;
  recs.forEach(r => Object.values(r.marks).forEach(v => (v === 'P' ? P++ : A++)));
  const days = new Set(recs.map(r => r.date));
  const weeks = {};
  recs.forEach(r => {
    const w = (weeks[weekStart(r.date)] ??= { c: 0, p: 0, a: 0 });
    w.c++;
    Object.values(r.marks).forEach(v => (v === 'P' ? w.p++ : w.a++));
  });
  const exams = D.exams.filter(e => e.exam_date.startsWith(month) && (!batch || e.batch === batch));
  const rows = D.students.filter(s => !batch || s.batch === batch)
    .map(s => ({ s, a: attStat(D, s.id, f), e: examStat(D, s.id, e => e.exam_date.startsWith(month) && (!batch || e.batch === batch)) }))
    .filter(x => x.a.t || x.e.ex);
  const ranked = rows.filter(x => x.a.t).sort((a, b) => b.a.pc - a.a.pc);
  const pct = P + A ? round1((P / (P + A)) * 100) : 0;

  const exportCSV = () => download(`report-${month}.csv`, toCSV([
    ['ID', 'Name', 'Batch', 'Present', 'Absent', 'Attendance %', 'Exams taken', 'Exams missed', 'Avg exam %', 'Fee'],
    ...rows.map(x => [x.s.code, x.s.name, x.s.batch, x.a.p, x.a.a, x.a.pc ?? '', x.e.taken, x.e.missed, x.e.avg ?? '', paid(D, x.s.id, month) ? 'Paid' : 'Due'])
  ]), 'text/csv');

  const T = ({ head, children }) => (
    <div className="w"><table><thead><tr>{head.map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>
  );

  return (
    <>
      <div className="row np">
        <input type="month" value={month} onChange={e => e.target.value && setMonth(e.target.value)} />
        <select value={batch} onChange={e => setBatch(e.target.value)}><option value="">All batches</option>{D.batchNames.map(b => <option key={b}>{b}</option>)}</select>
      </div>
      <div className="g">
        {[['Class days', days.size], ['Class sessions', recs.length], ['Present marks', P], ['Absent marks', A], ['Attendance', pct + '%'], ['Exams', exams.length]]
          .map(x => <div className="s" key={x[0]}><b>{x[1]}</b><span>{x[0]}</span></div>)}
      </div>
      <div style={{ display: 'flex', height: 14, borderRadius: 7, overflow: 'hidden', background: 'var(--r)' }}>
        <div style={{ width: (P + A ? (P / (P + A)) * 100 : 0) + '%', background: 'var(--g)' }} />
      </div>
      <p className="mu">Green = present, red = absent</p>

      <h3>Highest / lowest</h3>
      <p>{ranked.length ? `Highest: ${ranked[0].s.name} (${ranked[0].a.pc}%) · Lowest: ${ranked[ranked.length - 1].s.name} (${ranked[ranked.length - 1].a.pc}%)` : 'No data'}</p>

      <h3>Weekly</h3>
      <T head={['Week of', 'Sessions', 'P', 'A', '%']}>
        {Object.keys(weeks).sort().map(w => { const x = weeks[w]; return <tr key={w}><td>{w}</td><td>{x.c}</td><td>{x.p}</td><td>{x.a}</td><td>{Math.round((x.p / (x.p + x.a || 1)) * 100)}%</td></tr>; })}
      </T>

      <h3>Batch comparison</h3>
      <T head={['Batch', 'Attendance']}>
        {D.batchNames.map(b => <tr key={b}><td>{b}</td><td>{batchAtt(D, b, month).pc}%</td></tr>)}
      </T>

      <h3>Per student</h3>
      <T head={['Student', 'P', 'A', 'Att %', 'Exams taken', 'Missed', 'Avg %', 'Trend', 'Fee']}>
        {rows.map(x => (
          <tr key={x.s.id}>
            <td>{x.s.name}</td><td>{x.a.p}</td><td>{x.a.a}</td>
            <td className={x.a.pc != null && x.a.pc < low ? 'A' : ''}>{x.a.pc ?? '-'}</td>
            <td>{x.e.taken}</td><td>{x.e.missed}</td><td>{x.e.avg ?? '-'}</td><td>{trend(D, x.s.id)}</td>
            <td className={paid(D, x.s.id, month) ? 'P' : 'A'}>{paid(D, x.s.id, month) ? 'Paid' : 'Due'}</td>
          </tr>
        ))}
      </T>

      <h3>Exams</h3>
      <T head={['Exam', 'Date', 'Took', 'Avg', 'Pass']}>
        {exams.map(e => { const s = examStats(D, e); return <tr key={e.id}><td>{e.name}</td><td>{e.exam_date}</td><td>{s.taken}/{s.total}</td><td>{s.avg ?? '-'}/{e.total_marks}</td><td>{s.pass ?? '-'}%</td></tr>; })}
      </T>

      <div className="row np">
        <button className="b p" onClick={() => window.print()}>Print / Save PDF</button>
        <button className="b" onClick={exportCSV}>Export CSV</button>
      </div>
    </>
  );
}
