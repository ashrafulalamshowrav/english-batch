import { useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { useStore } from '../store.jsx';
import { useUI } from '../ui.jsx';
import { CLASSES, GRADES, download, sha256, toCSV } from '../lib/utils.js';
import { convertLegacy, isLegacy } from '../lib/legacy.js';
import { BulkImport, NewBatch, RenameBatch } from '../components/modals.jsx';

export default function Settings() {
  const { D, user, busy, saveSettings, deleteBatch, exportAll, writeAll, eraseAll } = useStore();
  const ui = useUI();
  const s = D.settings;
  const [f, setF] = useState({
    app_name: s.app_name, teacher_name: s.teacher_name, default_class: s.default_class, default_batch: s.default_batch,
    default_fee: s.default_fee, low_attendance: s.low_attendance, pass_mark: s.pass_mark,
    color_present: s.color_present, color_absent: s.color_absent, grade_limits: s.grade_limits.map(String)
  });
  const [pin, setPin] = useState('');
  const set = k => e => setF({ ...f, [k]: e.target.value });

  const save = () => {
    const g = f.grade_limits.map(Number);
    for (let i = 0; i < 6; i++) if (isNaN(g[i]) || g[i] < 0 || g[i] > 100 || (i && g[i] >= g[i - 1])) return ui.alert('Grade limits must go down: A+ > A > A- > B > C > D (0 to 100).');
    const low = Number(f.low_attendance), pass = Number(f.pass_mark), fee = Number(f.default_fee);
    if (!(low >= 0 && low <= 100) || !(pass >= 0 && pass <= 100)) return ui.alert('Percentages must be between 0 and 100.');
    if (!(fee >= 0)) return ui.alert('Default fee must be 0 or more.');
    if (!f.app_name.trim()) return ui.alert('App name is required.');
    saveSettings({ app_name: f.app_name.trim(), teacher_name: f.teacher_name.trim(), default_class: f.default_class, default_batch: f.default_batch, default_fee: fee, low_attendance: low, pass_mark: pass, grade_limits: g, color_present: f.color_present, color_absent: f.color_absent });
  };

  const setPinNow = async () => {
    if (!/^\d{4,}$/.test(pin)) return ui.alert('PIN must be at least 4 digits.');
    if (await saveSettings({ pin_hash: await sha256(pin) })) { setPin(''); ui.toast('PIN set'); }
  };

  const backup = () => download(`english-batch-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(exportAll()), 'application/json');

  const restore = e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const r = new FileReader();
    r.onload = () => {
      let o;
      try { o = JSON.parse(String(r.result)); } catch { return ui.alert('This file is not a valid backup.'); }
      let tables;
      if (o && o.tables && Array.isArray(o.tables.students)) tables = o.tables;
      else if (isLegacy(o)) tables = convertLegacy(o);
      else return ui.alert('This file is not a valid backup.');
      ui.ask(`Replace ALL current data with this backup?\n${tables.students.length} students, ${(tables.exams || []).length} exams.`, () => writeAll(tables), 'Restore');
    };
    r.readAsText(file);
  };

  const exportStudents = () => download('students.csv', toCSV([
    ['ID', 'Name', 'Institution', 'Class', 'WhatsApp', 'Guardian', 'Batch', 'Admission', 'Status', 'Monthly fee'],
    ...D.students.map(x => [x.code, x.name, x.institution, x.class, x.whatsapp, x.guardian, x.batch, x.admission_date, x.status, x.monthly_fee ?? ''])
  ]), 'text/csv');

  const delBatch = b => {
    if (D.students.some(x => x.batch === b)) return ui.alert('This batch still has students. Move them to another batch or rename the batch instead.');
    ui.ask(`Delete the empty batch ${b}?`, () => deleteBatch(b), '🗑 Delete');
  };

  return (
    <>
      <h3>App & teacher</h3>
      <label>App name</label><input value={f.app_name} onChange={set('app_name')} />
      <label>Teacher name</label><input value={f.teacher_name} onChange={set('teacher_name')} />
      <label>Default class for new students</label>
      <select value={f.default_class} onChange={set('default_class')}>{CLASSES.map(c => <option key={c}>{c}</option>)}</select>
      <label>Default batch for new students</label>
      <select value={f.default_batch} onChange={set('default_batch')}><option value="">(none)</option>{D.batchNames.map(b => <option key={b}>{b}</option>)}</select>
      <label>Default monthly fee</label><input type="number" min="0" value={f.default_fee} onChange={set('default_fee')} />

      <h3>Attendance</h3>
      <label>Low-attendance alert below (%)</label><input type="number" value={f.low_attendance} onChange={set('low_attendance')} />
      <div className="row">
        <label style={{ margin: 0 }}>Present colour <input type="color" value={f.color_present} onChange={set('color_present')} /></label>
        <label style={{ margin: 0 }}>Absent colour <input type="color" value={f.color_absent} onChange={set('color_absent')} /></label>
      </div>

      <h3>Grading (minimum % for each grade)</h3>
      <div className="g">
        {GRADES.map((gr, i) => (
          <div key={gr}><label>{gr}</label>
            <input type="number" value={f.grade_limits[i]} onChange={e => setF({ ...f, grade_limits: f.grade_limits.map((v, j) => (j === i ? e.target.value : v)) })} />
          </div>
        ))}
      </div>
      <label>Pass mark (%)</label><input type="number" value={f.pass_mark} onChange={set('pass_mark')} />
      <div className="row"><button className="b p" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save settings'}</button></div>

      <h3>Batches</h3>
      {D.batchNames.map(b => (
        <div className="li" key={b}>
          <span>{b}<br /><span className="mu">{D.students.filter(x => x.batch === b).length} students</span></span>
          <span>
            <button className="b" onClick={() => ui.open(<RenameBatch name={b} />)}>Rename</button>{' '}
            <button className="b d" onClick={() => delBatch(b)}>Delete</button>
          </span>
        </div>
      ))}
      <div className="row"><button className="b" onClick={() => ui.open(<NewBatch />)}>+ New batch</button></div>

      <h3>Backup & restore</h3>
      <p className="mu">Your data is stored securely in the cloud and syncs to every device you sign in on. Download a backup file now and then for extra safety.</p>
      <div className="row">
        <button className="b p" onClick={backup}>Download backup</button>
        <label className="b" style={{ margin: 0, cursor: 'pointer', color: 'var(--tx)', fontSize: 15 }}>
          Restore / import old backup
          <input type="file" accept=".json" hidden onChange={restore} />
        </label>
        <button className="b" onClick={exportStudents}>Export students CSV</button>
        <button className="b" onClick={() => ui.open(<BulkImport />)}>Import students</button>
      </div>

      <h3>App lock</h3>
      <p className="mu">Asks for a PIN each time the app is opened. Your Google sign-in is what protects the data itself.</p>
      <div className="row">
        <input type="password" inputMode="numeric" placeholder="4+ digit PIN" value={pin} onChange={e => setPin(e.target.value)} />
        <button className="b" onClick={setPinNow}>{s.pin_hash ? 'Change' : 'Set'} PIN</button>
        {s.pin_hash && <button className="b d" onClick={() => saveSettings({ pin_hash: '' })}>Remove</button>}
      </div>

      <h3>Account</h3>
      <p className="mu">Signed in as {user.email}</p>
      <div className="row"><button className="b" onClick={() => supabase.auth.signOut()}>Sign out</button></div>

      <h3>Danger zone</h3>
      <div className="row">
        <button className="b d" onClick={() => ui.ask('Erase ALL students, attendance, exams and fees? Download a backup first.',
          () => ui.ask('Last check: this cannot be undone. Erase everything?', () => eraseAll(), 'Erase all'), 'Continue')}>Erase all data</button>
      </div>
      <h3>About</h3>
      <p className="mu">Cloud student manager. Grades and pass mark apply to all exams.</p>
    </>
  );
}
