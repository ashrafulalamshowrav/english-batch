import { useState } from 'react';
import { useStore } from '../store.jsx';
import { useUI } from '../ui.jsx';
import { useNav } from '../nav.js';
import { examStats } from '../lib/calc.js';
import { gradeOf, round1 } from '../lib/utils.js';
import { ExamForm } from '../components/modals.jsx';

function Detail({ e, back }) {
  const { D, setResult, deleteExam } = useStore();
  const ui = useUI();
  const [byMarks, setByMarks] = useState(false);
  const s = examStats(D, e);
  const list = [...s.list].sort((a, b) => (byMarks ? (e.marks[b.id]?.v === '' || !e.marks[b.id] ? -1 : e.marks[b.id].v) - (e.marks[a.id]?.v === '' || !e.marks[a.id] ? -1 : e.marks[a.id].v) : a.name.localeCompare(b.name)));

  const saveMarks = (sid, raw) => {
    const m = e.marks[sid];
    if (raw === '') return m ? setResult(e.id, sid, null) : null;
    const v = Number(raw);
    if (!(v >= 0 && v <= e.total_marks)) return ui.alert(`Marks must be between 0 and ${e.total_marks}.`);
    if (m && m.v === v && m.taken) return null;
    return setResult(e.id, sid, { taken: true, marks: v });
  };
  const toggle = (sid, on) => {
    const m = e.marks[sid];
    if (on && (!m || m.v === '')) return ui.alert('Enter marks first.');
    return setResult(e.id, sid, { taken: on, marks: m && m.v !== '' ? m.v : null });
  };

  const stats = [['Students', s.total], ['Took', s.taken], ['Not taken', s.not], ['Highest', s.hi ?? '-'], ['Lowest', s.lo ?? '-'], ['Average', s.avg ?? '-'], ['Pass rate', s.pass == null ? '-' : s.pass + '%']];
  return (
    <>
      <div className="row">
        <button className="b" onClick={back}>‹ All exams</button>
        <button className="b" onClick={() => ui.open(<ExamForm id={e.id} />)}>Edit</button>
        <button className="b d" onClick={() => ui.ask('Delete this exam and all its marks?', async () => { if (await deleteExam(e.id)) back(); }, '🗑 Delete')}>Delete</button>
        <button className="b" onClick={() => setByMarks(!byMarks)}>Sort by marks</button>
      </div>
      <h3>{e.name} <span className="mu">{e.batch} · {e.exam_date} · /{e.total_marks}</span></h3>
      <div className="g">{stats.map(x => <div className="s" key={x[0]}><b>{x[1]}</b><span>{x[0]}</span></div>)}</div>
      <div className="w">
        <table>
          <thead><tr><th>Student</th><th>Taken</th><th>Marks</th><th>%</th><th>Grade</th></tr></thead>
          <tbody>
            {list.map(st => {
              const m = e.marks[st.id] || { taken: false, v: '' };
              const p = m.taken && m.v !== '' ? (m.v / e.total_marks) * 100 : null;
              return (
                <tr key={st.id}>
                  <td>{st.name}</td>
                  <td><input type="checkbox" checked={!!m.taken} onChange={ev => toggle(st.id, ev.target.checked)} /></td>
                  <td><input type="number" style={{ width: 70 }} key={st.id + ':' + m.v} defaultValue={m.v} onBlur={ev => saveMarks(st.id, ev.target.value)} /></td>
                  <td>{p == null ? '-' : round1(p) + '%'}</td>
                  <td>{p == null ? '-' : gradeOf(p, D.settings.grade_limits)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function Exams() {
  const { D } = useStore();
  const ui = useUI();
  const nav = useNav();
  const [openId, setOpenId] = useState(nav.sel.examId || null);
  const e = openId && D.exams.find(x => x.id === openId);
  if (e) return <Detail e={e} back={() => setOpenId(null)} />;
  return (
    <>
      <div className="row"><button className="b p" onClick={() => ui.open(<ExamForm onCreated={setOpenId} />)}>+ Create exam</button></div>
      {[...D.exams].sort((a, b) => b.exam_date.localeCompare(a.exam_date)).map(x => {
        const s = examStats(D, x);
        return (
          <div className="li click" key={x.id} onClick={() => setOpenId(x.id)}>
            <span>{x.name}<br /><span className="mu">{x.batch} · {x.exam_date} · {x.exam_type} · {x.subject || ''}</span></span>
            <span>{s.taken}/{s.total}<br /><span className="mu">avg {s.avg ?? '-'}/{x.total_marks}</span></span>
          </div>
        );
      })}
      {!D.exams.length && <p className="mu">No exams yet.</p>}
    </>
  );
}
