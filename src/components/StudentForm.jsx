import { useState } from 'react';
import { useStore } from '../store.jsx';
import { useUI } from '../ui.jsx';
import { CLASSES, phoneOk, today } from '../lib/utils.js';

export default function StudentForm({ id, batch }) {
  const { D, saveStudent, deleteStudent, busy } = useStore();
  const ui = useUI();
  const ex = id ? D.students.find(s => s.id === id) : null;
  const [f, setF] = useState(() => ex
    ? { ...ex, institution: ex.institution || '', whatsapp: ex.whatsapp || '', guardian: ex.guardian || '', monthly_fee: ex.monthly_fee ?? '', note: ex.note || '' }
    : { name: '', institution: '', class: D.settings.default_class, whatsapp: '', guardian: '', batch: batch || D.settings.default_batch || '', admission_date: today(), status: 'Active', monthly_fee: '', note: '' });
  const [err, setErr] = useState({});
  const set = k => e => setF({ ...f, [k]: e.target.value });

  const submit = async e => {
    e.preventDefault();
    const er = {};
    if (!f.name.trim()) er.name = 'Name is required';
    if (!f.batch.trim()) er.batch = 'Batch is required';
    if (!phoneOk(f.whatsapp)) er.whatsapp = 'Use a valid number like 01XXXXXXXXX';
    if (!phoneOk(f.guardian)) er.guardian = 'Use a valid number like 01XXXXXXXXX';
    if (f.monthly_fee !== '' && !(Number(f.monthly_fee) >= 0)) er.monthly_fee = 'Enter a valid amount';
    setErr(er);
    if (Object.keys(er).length) return;
    if (await saveStudent(f, id)) ui.close();
  };

  const del = () => ui.ask(
    `Delete ${ex.name} (${ex.code}) permanently?\nTheir attendance, exam marks and fee records are removed too. To keep the history, set the student Inactive instead.`,
    async () => { if (await deleteStudent(id)) ui.close(); }, '🗑 Delete'
  );

  const Err = ({ k }) => (err[k] ? <div className="err">{err[k]}</div> : null);
  return (
    <form onSubmit={submit}>
      <h3>{id ? 'Edit' : 'New'} student{ex ? ` · ${ex.code}` : ''}</h3>
      <label>Full name *</label><input value={f.name} onChange={set('name')} /><Err k="name" />
      <label>School/College</label><input value={f.institution} onChange={set('institution')} />
      <label>Class</label>
      <select value={f.class} onChange={set('class')}>{CLASSES.map(c => <option key={c}>{c}</option>)}</select>
      <label>WhatsApp number</label><input inputMode="tel" value={f.whatsapp} onChange={set('whatsapp')} /><Err k="whatsapp" />
      <label>Guardian number</label><input inputMode="tel" value={f.guardian} onChange={set('guardian')} /><Err k="guardian" />
      <label>Batch *</label>
      <input list="batch-list" value={f.batch} onChange={set('batch')} />
      <datalist id="batch-list">{D.batchNames.map(b => <option key={b} value={b} />)}</datalist><Err k="batch" />
      <label>Admission date</label><input type="date" value={f.admission_date} onChange={set('admission_date')} />
      <label>Status</label>
      <select value={f.status} onChange={set('status')}><option>Active</option><option>Inactive</option></select>
      <label>Monthly fee (blank = default)</label><input type="number" min="0" value={f.monthly_fee} onChange={set('monthly_fee')} /><Err k="monthly_fee" />
      <label>Notes (private)</label><textarea rows="2" value={f.note} onChange={set('note')} />
      <div className="row">
        <button className="b p" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        <button className="b" type="button" onClick={ui.close}>Cancel</button>
        {id && <button className="b d" type="button" onClick={del}>🗑 Delete student</button>}
      </div>
    </form>
  );
}
