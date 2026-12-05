import { useState } from 'react';
import { useStore } from '../store.jsx';
import { useUI } from '../ui.jsx';
import { EXAM_TYPES, parseCSV, phoneOk, today, download } from '../lib/utils.js';

export function TextOut({ title, text, file }) {
  const ui = useUI();
  return (
    <div>
      <h3>{title}</h3>
      <textarea rows="10" style={{ width: '100%' }} readOnly value={text} onFocus={e => e.target.select()} />
      <div className="row">
        <button className="b p" onClick={() => { navigator.clipboard?.writeText(text); ui.toast('Copied'); }}>Copy</button>
        {file && <button className="b c1" onClick={() => download(file, text, file.endsWith('.csv') ? 'text/csv' : 'text/plain')}>Download</button>}
        <button className="b" onClick={ui.close}>Close</button>
      </div>
    </div>
  );
}

export function NewBatch({ onCreated }) {
  const { D, addBatch, busy } = useStore();
  const ui = useUI();
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const go = async e => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return setErr('Enter a batch name.');
    if (D.batchNames.includes(n)) return setErr('This batch already exists.');
    if (await addBatch(n)) { ui.close(); onCreated && onCreated(n); }
  };
  return (
    <form onSubmit={go}>
      <h3>New batch</h3>
      <label>Batch name *</label>
      <input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="e.g. HSC 2027 Sat-Mon" />
      {err && <div className="err">{err}</div>}
      <div className="row">
        <button className="b p" type="submit" disabled={busy}>{onCreated ? 'Next: add first student' : 'Create batch'}</button>
        <button className="b" type="button" onClick={ui.close}>Cancel</button>
      </div>
    </form>
  );
}

export function RenameBatch({ name }) {
  const { D, renameBatch, busy } = useStore();
  const ui = useUI();
  const [v, setV] = useState(name);
  const [err, setErr] = useState('');
  const save = async (merge = false) => {
    const n = v.trim();
    if (!n) return setErr('Enter a batch name.');
    if (n === name) return ui.close();
    if (D.batchNames.includes(n) && !merge) return ui.ask('A batch with this name already exists. Merge them?', () => save(true), 'Merge');
    if (await renameBatch(name, n)) ui.close();
  };
  return (
    <div>
      <h3>Rename batch</h3>
      <p className="mu">Students, attendance and exam records move to the new name automatically.</p>
      <label>Batch name</label>
      <input value={v} onChange={e => setV(e.target.value)} />
      {err && <div className="err">{err}</div>}
      <div className="row">
        <button className="b p" disabled={busy} onClick={() => save()}>Save</button>
        <button className="b" onClick={ui.close}>Cancel</button>
      </div>
    </div>
  );
}

export function BulkImport() {
  const { importStudents, busy } = useStore();
  const ui = useUI();
  const [text, setText] = useState('');
  const readFile = e => {
    const f = e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => setText(String(r.result).replace(/^\ufeff/, ''));
    r.readAsText(f);
  };
  const go = async () => {
    const rows = [], bad = [];
    parseCSV(text).forEach((r, i) => {
      if (/^(student\s*)?(name|id)/i.test(r[0].trim())) return;
      const [name, institution, cls, whatsapp, guardian, batch] = r.map(x => (x || '').trim());
      if (!name || !batch || !phoneOk(whatsapp) || !phoneOk(guardian)) { bad.push(i + 1); return; }
      rows.push({ name, institution, class: cls || 'HSC', whatsapp, guardian, batch, admission_date: today(), status: 'Active', monthly_fee: '', note: '' });
    });
    if (!rows.length) return ui.alert('No valid rows found.' + (bad.length ? ` Skipped lines: ${bad.join(', ')}.` : ''));
    if (await importStudents(rows)) {
      ui.close();
      if (bad.length) ui.alert(`${rows.length} added. Skipped ${bad.length} row(s) with missing name/batch or a bad phone number (line ${bad.join(', ')}).`);
    }
  };
  return (
    <div>
      <h3>Bulk add / import</h3>
      <p className="mu">One student per line: name, institution, class, whatsapp, guardian, batch. Or choose a CSV file with the same columns (header row optional).</p>
      <textarea rows="7" style={{ width: '100%' }} value={text} onChange={e => setText(e.target.value)} />
      <input type="file" accept=".csv,.txt" onChange={readFile} />
      <div className="row">
        <button className="b p" disabled={busy} onClick={go}>{busy ? 'Importing…' : 'Import'}</button>
        <button className="b" onClick={ui.close}>Cancel</button>
      </div>
    </div>
  );
}

export function ExamForm({ id, batch, onCreated }) {
  const { D, saveExam, busy } = useStore();
  const ui = useUI();
  const ex = id ? D.exams.find(e => e.id === id) : null;
  const [f, setF] = useState(() => ex
    ? { ...ex, subject: ex.subject || '', description: ex.description || '' }
    : { name: '', batch: batch || D.batchNames[0] || '', exam_date: today(), subject: 'English', total_marks: 100, exam_type: 'Weekly', description: '' });
  const [err, setErr] = useState('');
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const submit = async e => {
    e.preventDefault();
    if (!f.name.trim() || !f.batch) return setErr('Name and batch are required.');
    if (!(Number(f.total_marks) > 0)) return setErr('Total marks must be greater than 0.');
    if (await saveExam(f, id, onCreated)) ui.close();
  };
  return (
    <form onSubmit={submit}>
      <h3>{id ? 'Edit' : 'New'} exam</h3>
      <label>Name *</label><input value={f.name} onChange={set('name')} />
      <label>Batch *</label>
      <select value={f.batch} onChange={set('batch')}>
        <option value="">Select batch</option>
        {D.batchNames.map(b => <option key={b}>{b}</option>)}
      </select>
      <label>Date</label><input type="date" value={f.exam_date} onChange={set('exam_date')} />
      <label>Subject</label><input value={f.subject} onChange={set('subject')} />
      <label>Total marks *</label><input type="number" min="1" value={f.total_marks} onChange={set('total_marks')} />
      <label>Type</label>
      <select value={f.exam_type} onChange={set('exam_type')}>{EXAM_TYPES.map(t => <option key={t}>{t}</option>)}</select>
      <label>Description</label><textarea value={f.description} onChange={set('description')} />
      {err && <div className="err">{err}</div>}
      <div className="row">
        <button className="b p" type="submit" disabled={busy}>Save</button>
        <button className="b" type="button" onClick={ui.close}>Cancel</button>
      </div>
    </form>
  );
}
