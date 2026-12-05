import { useStore } from '../store.jsx';
import { useUI } from '../ui.jsx';
import { useNav } from '../nav.js';
import { attStat, dueList, examStat, examStats } from '../lib/calc.js';
import { today } from '../lib/utils.js';
import StudentForm from '../components/StudentForm.jsx';
import Profile from '../components/Profile.jsx';
import { ExamForm, NewBatch, RenameBatch } from '../components/modals.jsx';

const COLORS = ['#1a5fd0', '#7b3fe4', '#1e8e3e', '#e8710a', '#0b8f9e', '#c2185b', '#5f6b7a'];

export function BatchBox() {
  const { D } = useStore();
  const ui = useUI();
  const nav = useNav();
  return (
    <>
      <h3>Students by batch</h3>
      {D.batchNames.map(b => {
        const n = D.students.filter(s => s.batch === b).length;
        const a = D.students.filter(s => s.batch === b && s.status === 'Active').length;
        return (
          <div className="li" key={b}>
            <span>{b}<br /><span className="mu">{n} students ({a} active)</span></span>
            <span>
              <button className="b" onClick={() => ui.open(<StudentForm batch={b} />)}>+ Add</button>{' '}
              <button className="b" onClick={() => nav.go('attendance', { batch: b })}>Attendance</button>{' '}
              <button className="b" onClick={() => ui.open(<RenameBatch name={b} />)}>Rename</button>
            </span>
          </div>
        );
      })}
      {!D.batchNames.length && <p className="mu">No batches yet.</p>}
      <div className="row">
        <button className="b p" onClick={() => ui.open(<NewBatch onCreated={n => ui.open(<StudentForm batch={n} />)} />)}>+ New batch</button>
      </div>
    </>
  );
}

export default function Home() {
  const { D } = useStore();
  const ui = useUI();
  const nav = useNav();
  const td = today(), m = td.slice(0, 7);
  const act = D.students.filter(s => s.status === 'Active');
  const todays = D.attDays.filter(r => r.date === td);
  let P = 0, A = 0;
  todays.forEach(r => Object.values(r.marks).forEach(v => (v === 'P' ? P++ : A++)));
  const low = D.settings.low_attendance;
  const alerts = act.map(s => ({ s, a: attStat(D, s.id) })).filter(x => x.a.t && x.a.pc < low).sort((a, b) => a.a.pc - b.a.pc);
  const av = act.map(s => ({ s, e: examStat(D, s.id) })).filter(x => x.e.avg != null);
  const top = [...av].sort((a, b) => b.e.avg - a.e.avg).slice(0, 3);
  const weak = av.filter(x => x.e.avg < 40).sort((a, b) => a.e.avg - b.e.avg).slice(0, 5);
  const stats = [
    ['Total students (all batches)', D.students.length], ['Active', act.length], ['Batches', D.batchNames.length],
    ['Classes today', todays.length], ['Present today', P], ['Absent today', A],
    ['Exams this month', D.exams.filter(e => e.exam_date.startsWith(m)).length],
    ['Fees due this month', dueList(D, m).length]
  ];
  const activeBatches = D.batchNames.filter(b => act.some(s => s.batch === b));
  const recent = [...D.exams].sort((a, b) => b.exam_date.localeCompare(a.exam_date)).slice(0, 5);
  const Row = ({ x, c }) => (
    <div className="li click" onClick={() => ui.open(<Profile id={x.s.id} />)}>
      <span>{x.s.name} <span className="mu">{x.s.batch}</span></span><span className={c}>{x.e.avg}%</span>
    </div>
  );

  return (
    <>
      <div className="g">
        {stats.map((x, i) => <div className="s" key={x[0]} style={{ borderLeft: `4px solid ${COLORS[i % 7]}` }}><b>{x[1]}</b><span>{x[0]}</span></div>)}
      </div>
      <BatchBox />
      <div className="row">
        <button className="b p c1" onClick={() => ui.open(<StudentForm />)}>+ Add Student</button>
        <button className="b c2" onClick={() => nav.go('attendance')}>Take Attendance</button>
        <button className="b c3" onClick={() => ui.open(<ExamForm onCreated={id => nav.go('exams', { examId: id })} />)}>+ Create Exam</button>
        <button className="b c4" onClick={() => nav.go('exams')}>Enter Marks</button>
        <button className="b c6" onClick={() => nav.go('fees')}>Fees</button>
        <button className="b c5" onClick={() => nav.go('reports')}>Reports</button>
      </div>
      {top.length > 0 && <><h3>🏆 Top performers</h3>{top.map(x => <Row key={x.s.id} x={x} c="P" />)}</>}
      {weak.length > 0 && <><h3>🆘 Needs help (exam avg below 40%)</h3>{weak.map(x => <Row key={x.s.id} x={x} c="A" />)}</>}
      <h3>Attendance alerts (&lt;{low}%)</h3>
      {alerts.slice(0, 15).map(x => (
        <div className="li click" key={x.s.id} onClick={() => ui.open(<Profile id={x.s.id} />)}><span>{x.s.name}</span><span className="A">{x.a.pc}%</span></div>
      ))}
      {!alerts.length && <p className="mu">None.</p>}
      <h3>Today’s attendance</h3>
      {activeBatches.map(b => {
        const r = todays.find(x => x.batch === b);
        const n = act.filter(s => s.batch === b).length;
        const vals = r ? Object.values(r.marks) : [];
        return (
          <div className="li" key={b}><span>{b}</span>
            <span className={r ? '' : 'U'}>{r ? `${vals.filter(v => v === 'P').length} P / ${vals.filter(v => v === 'A').length} A` : `Not taken (${n} students)`}</span>
          </div>
        );
      })}
      {!activeBatches.length && <p className="mu">No batches yet.</p>}
      <h3>Recent exams</h3>
      {recent.map(e => {
        const s = examStats(D, e);
        return (
          <div className="li click" key={e.id} onClick={() => nav.go('exams', { examId: e.id })}>
            <span>{e.name} <span className="mu">{e.batch} · {e.exam_date}</span></span><span>{s.taken} taken · avg {s.avg ?? '-'}</span>
          </div>
        );
      })}
      {!recent.length && <p className="mu">No exams yet.</p>}
    </>
  );
}
