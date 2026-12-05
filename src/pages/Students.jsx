import { useState } from 'react';
import { useStore } from '../store.jsx';
import { useUI } from '../ui.jsx';
import { CLASSES, toCSV, download } from '../lib/utils.js';
import StudentForm from '../components/StudentForm.jsx';
import Profile from '../components/Profile.jsx';
import { BulkImport, NewBatch } from '../components/modals.jsx';

export default function Students() {
  const { D } = useStore();
  const ui = useUI();
  const [q, setQ] = useState('');
  const [fb, setFb] = useState(''), [fc, setFc] = useState(''), [fs, setFs] = useState(''), [sort, setSort] = useState('n');

  const list = D.students
    .filter(s => (!fb || s.batch === fb) && (!fc || s.class === fc) && (!fs || s.status === fs) &&
      (!q || [s.name, s.institution, s.whatsapp, s.guardian, s.code].join(' ').toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (sort === 'd' ? b.admission_date.localeCompare(a.admission_date) : a.name.localeCompare(b.name)));

  const copy = t => { if (t) { navigator.clipboard?.writeText(t); ui.toast('Copied ' + t); } };
  const exportCSV = () => download('students.csv', toCSV([
    ['ID', 'Name', 'Institution', 'Class', 'WhatsApp', 'Guardian', 'Batch', 'Admission', 'Status', 'Monthly fee'],
    ...D.students.map(s => [s.code, s.name, s.institution, s.class, s.whatsapp, s.guardian, s.batch, s.admission_date, s.status, s.monthly_fee ?? ''])
  ]), 'text/csv');

  return (
    <>
      <div className="row">
        <input placeholder="Search name, school, phone, ID" value={q} onChange={e => setQ(e.target.value)} />
        <button className="b p" onClick={() => ui.open(<StudentForm />)}>+ Add</button>
        <button className="b" onClick={() => ui.open(<NewBatch />)}>+ Batch</button>
      </div>
      <div className="row">
        <select value={fb} onChange={e => setFb(e.target.value)}><option value="">All batches</option>{D.batchNames.map(b => <option key={b}>{b}</option>)}</select>
        <select value={fc} onChange={e => setFc(e.target.value)}><option value="">All classes</option>{CLASSES.map(c => <option key={c}>{c}</option>)}</select>
        <select value={fs} onChange={e => setFs(e.target.value)}><option value="">Any status</option><option>Active</option><option>Inactive</option></select>
        <select value={sort} onChange={e => setSort(e.target.value)}><option value="n">A–Z</option><option value="d">Newest</option></select>
      </div>
      <div className="row">
        <button className="b" onClick={() => ui.open(<BulkImport />)}>Bulk add / Import CSV</button>
        <button className="b" onClick={exportCSV}>Export CSV</button>
        <span className="mu">{list.length} shown</span>
      </div>
      <div className="w">
        <table>
          <thead><tr><th>ID</th><th>Name</th><th>Institution</th><th>Class</th><th>Batch</th><th>WhatsApp</th><th>Guardian</th><th>Status</th></tr></thead>
          <tbody>
            {list.map(s => (
              <tr key={s.id}>
                <td>{s.code}</td>
                <td><a href="#" onClick={e => { e.preventDefault(); ui.open(<Profile id={s.id} />); }}>{s.name}</a></td>
                <td>{s.institution}</td><td>{s.class}</td><td>{s.batch}</td>
                <td style={{ cursor: 'pointer' }} onClick={() => copy(s.whatsapp)}>{s.whatsapp}</td>
                <td style={{ cursor: 'pointer' }} onClick={() => copy(s.guardian)}>{s.guardian}</td>
                <td>{s.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!list.length && <p className="mu">No students found.</p>}
    </>
  );
}
