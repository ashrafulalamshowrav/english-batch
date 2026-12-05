import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './lib/supabase.js';
import { DEFAULT_LIMITS, DEFAULT_SETTINGS, friendly, today } from './lib/utils.js';
import { useUI } from './ui.jsx';

const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

const EMPTY = { students: [], batches: [], attendance: [], exams: [], results: [], fees: [], diary: [], settings: null };
const ZERO = '00000000-0000-0000-0000-000000000000';

const unwrap = ({ data, error }) => { if (error) throw error; return data; };

async function fetchAll(table) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const rows = unwrap(await supabase.from(table).select('*').order('id').range(from, from + 999));
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}

async function insertChunks(table, rows) {
  for (let i = 0; i < rows.length; i += 500) unwrap(await supabase.from(table).insert(rows.slice(i, i + 500)));
}

const strip = rows => rows.map(({ owner_id, ...r }) => r);

export function DataProvider({ user, children }) {
  const ui = useUI();
  const [raw, setRaw] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);
  const rawRef = useRef(raw);
  rawRef.current = raw;

  const upd = (key, fn) => setRaw(p => ({ ...p, [key]: fn(p[key]) }));

  const reload = useCallback(async () => {
    setLoading(true); setLoadError('');
    try {
      const [students, batches, attendance, exams, results, fees, diary, settings] = await Promise.all([
        fetchAll('students'), fetchAll('batches'), fetchAll('attendance'), fetchAll('exams'),
        fetchAll('exam_results'), fetchAll('fee_payments'), fetchAll('class_diary'),
        supabase.from('app_settings').select('*').maybeSingle().then(unwrap)
      ]);
      setRaw({ students, batches, attendance, exams, results, fees, diary, settings });
    } catch (e) { setLoadError(friendly(e)); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { reload(); }, [reload, user.id]);

  /** Derived, ready-to-use view of the data (same shape the UI code works with). */
  const D = useMemo(() => {
    const settings = { ...DEFAULT_SETTINGS, ...(raw.settings || {}) };
    ['default_fee', 'low_attendance', 'pass_mark'].forEach(k => { settings[k] = Number(settings[k]); });
    if (!Array.isArray(settings.grade_limits) || settings.grade_limits.length !== 6) settings.grade_limits = DEFAULT_LIMITS;
    const days = new Map();
    for (const r of raw.attendance) {
      const k = r.class_date + '|' + r.batch;
      let o = days.get(k);
      if (!o) { o = { date: r.class_date, batch: r.batch, marks: {} }; days.set(k, o); }
      o.marks[r.student_id] = r.status;
    }
    const resMap = {};
    for (const r of raw.results) (resMap[r.exam_id] ??= {})[r.student_id] = { taken: r.taken, v: r.marks == null ? '' : Number(r.marks) };
    const exams = raw.exams.map(e => ({ ...e, total_marks: Number(e.total_marks), marks: resMap[e.id] || {} }));
    const pay = {};
    for (const f of raw.fees) (pay[f.month] ??= {})[f.student_id] = { amt: Number(f.amount), date: f.paid_on };
    const diary = {};
    for (const r of raw.diary) diary[r.class_date + '|' + r.batch] = { topic: r.topic || '', hw: r.homework || '' };
    const batchNames = [...new Set([...raw.batches.map(b => b.name), ...raw.students.map(s => s.batch).filter(Boolean)])].sort();
    return { students: raw.students, settings, attDays: [...days.values()], exams, pay, diary, batchNames, batches: raw.batches };
  }, [raw]);

  /** run an async action with busy state + friendly error dialog. Returns true on success. */
  const run = async (fn, okMsg) => {
    setBusy(true);
    try { await fn(); if (okMsg) ui.toast(okMsg); return true; }
    catch (e) { ui.alert(friendly(e)); return false; }
    finally { setBusy(false); }
  };

  const ensureBatch = async (name, cls) => {
    if (!name || rawRef.current.batches.some(b => b.name === name)) return;
    const row = unwrap(await supabase.from('batches').insert({ name, class: cls || null }).select().single());
    upd('batches', l => [...l, row]);
  };

  const studentRow = f => ({
    name: f.name.trim(), institution: f.institution?.trim() || null, class: f.class,
    whatsapp: f.whatsapp?.trim() || null, guardian: f.guardian?.trim() || null, batch: f.batch.trim(),
    admission_date: f.admission_date || today(), status: f.status,
    monthly_fee: f.monthly_fee === '' || f.monthly_fee == null ? null : Number(f.monthly_fee),
    note: f.note?.trim() || null
  });

  const actions = {
    reload,

    saveStudent: (f, id) => run(async () => {
      const row = studentRow(f);
      await ensureBatch(row.batch, row.class);
      if (id) {
        const r = unwrap(await supabase.from('students').update(row).eq('id', id).select().single());
        upd('students', l => l.map(s => (s.id === id ? r : s)));
      } else {
        const r = unwrap(await supabase.from('students').insert(row).select().single());
        upd('students', l => [...l, r]);
      }
    }, 'Saved'),

    deleteStudent: id => run(async () => {
      unwrap(await supabase.from('students').delete().eq('id', id));
      setRaw(p => ({
        ...p,
        students: p.students.filter(s => s.id !== id),
        attendance: p.attendance.filter(r => r.student_id !== id),
        results: p.results.filter(r => r.student_id !== id),
        fees: p.fees.filter(r => r.student_id !== id)
      }));
    }, 'Student deleted'),

    importStudents: rows => run(async () => {
      const batches = [...new Set(rows.map(r => r.batch))];
      for (const b of batches) await ensureBatch(b);
      const created = [];
      for (let i = 0; i < rows.length; i += 200) {
        created.push(...unwrap(await supabase.from('students').insert(rows.slice(i, i + 200).map(studentRow)).select()));
      }
      upd('students', l => [...l, ...created]);
    }, 'Students imported'),

    setAttendance: async (date, batch, sid, val) => {
      const before = rawRef.current.attendance;
      const without = before.filter(r => !(r.student_id === sid && r.class_date === date && r.batch === batch));
      setRaw(p => ({ ...p, attendance: val ? [...without, { student_id: sid, class_date: date, batch, status: val }] : without }));
      try {
        if (val) unwrap(await supabase.from('attendance').upsert({ student_id: sid, class_date: date, batch, status: val }, { onConflict: 'student_id,class_date,batch' }));
        else unwrap(await supabase.from('attendance').delete().eq('student_id', sid).eq('class_date', date).eq('batch', batch));
      } catch (e) { ui.alert(friendly(e)); setRaw(p => ({ ...p, attendance: before })); }
    },

    markAll: (date, batch, ids, val) => run(async () => {
      const rows = ids.map(sid => ({ student_id: sid, class_date: date, batch, status: val }));
      unwrap(await supabase.from('attendance').upsert(rows, { onConflict: 'student_id,class_date,batch' }));
      setRaw(p => ({
        ...p,
        attendance: [...p.attendance.filter(r => !(r.class_date === date && r.batch === batch && ids.includes(r.student_id))), ...rows]
      }));
    }),

    clearAttendance: (date, batch) => run(async () => {
      unwrap(await supabase.from('attendance').delete().eq('class_date', date).eq('batch', batch));
      upd('attendance', l => l.filter(r => !(r.class_date === date && r.batch === batch)));
    }, 'Cleared'),

    saveExam: (f, id, onCreated) => run(async () => {
      const row = {
        name: f.name.trim(), batch: f.batch, exam_date: f.exam_date, subject: f.subject?.trim() || null,
        total_marks: Number(f.total_marks), exam_type: f.exam_type, description: f.description?.trim() || null
      };
      if (id) {
        const r = unwrap(await supabase.from('exams').update(row).eq('id', id).select().single());
        upd('exams', l => l.map(e => (e.id === id ? r : e)));
      } else {
        const r = unwrap(await supabase.from('exams').insert(row).select().single());
        upd('exams', l => [...l, r]);
        if (onCreated) onCreated(r.id);
      }
    }, 'Exam saved'),

    deleteExam: id => run(async () => {
      unwrap(await supabase.from('exams').delete().eq('id', id));
      setRaw(p => ({ ...p, exams: p.exams.filter(e => e.id !== id), results: p.results.filter(r => r.exam_id !== id) }));
    }, 'Exam deleted'),

    /** value: {taken, marks} or null to remove */
    setResult: (examId, sid, value) => run(async () => {
      if (!value) {
        unwrap(await supabase.from('exam_results').delete().eq('exam_id', examId).eq('student_id', sid));
        upd('results', l => l.filter(r => !(r.exam_id === examId && r.student_id === sid)));
      } else {
        const row = { exam_id: examId, student_id: sid, taken: value.taken, marks: value.marks };
        const r = unwrap(await supabase.from('exam_results').upsert(row, { onConflict: 'exam_id,student_id' }).select().single());
        upd('results', l => [...l.filter(x => !(x.exam_id === examId && x.student_id === sid)), r]);
      }
    }),

    setPayment: (sid, month, amount) => run(async () => {
      if (amount == null) {
        unwrap(await supabase.from('fee_payments').delete().eq('student_id', sid).eq('month', month));
        upd('fees', l => l.filter(f => !(f.student_id === sid && f.month === month)));
      } else {
        const r = unwrap(await supabase.from('fee_payments').upsert({ student_id: sid, month, amount }, { onConflict: 'student_id,month' }).select().single());
        upd('fees', l => [...l.filter(f => !(f.student_id === sid && f.month === month)), r]);
      }
    }),

    setDiary: (date, batch, topic, hw) => run(async () => {
      if (!topic && !hw) {
        unwrap(await supabase.from('class_diary').delete().eq('class_date', date).eq('batch', batch));
        upd('diary', l => l.filter(r => !(r.class_date === date && r.batch === batch)));
      } else {
        const r = unwrap(await supabase.from('class_diary').upsert({ batch, class_date: date, topic, homework: hw }, { onConflict: 'owner_id,batch,class_date' }).select().single());
        upd('diary', l => [...l.filter(x => !(x.class_date === date && x.batch === batch)), r]);
      }
    }),

    saveSettings: patch => run(async () => {
      const r = unwrap(await supabase.from('app_settings').upsert({ owner_id: user.id, ...patch }, { onConflict: 'owner_id' }).select().single());
      upd('settings', () => r);
    }, 'Settings saved'),

    addBatch: (name, cls) => run(() => ensureBatch(name.trim(), cls)),

    renameBatch: (oldName, newName) => run(async () => {
      unwrap(await supabase.rpc('rename_batch', { old_name: oldName, new_name: newName.trim() }));
      await reload();
    }, 'Batch renamed'),

    deleteBatch: name => run(async () => {
      unwrap(await supabase.from('batches').delete().eq('name', name));
      upd('batches', l => l.filter(b => b.name !== name));
    }, 'Batch deleted'),

    /** full backup as an object you can save as JSON */
    exportAll: () => ({
      app: 'showrav-english-batch', version: 2, exported_at: new Date().toISOString(),
      tables: {
        batches: strip(raw.batches), students: strip(raw.students), attendance: strip(raw.attendance),
        exams: strip(raw.exams), exam_results: strip(raw.results), fee_payments: strip(raw.fees),
        class_diary: strip(raw.diary), app_settings: raw.settings ? strip([raw.settings]) : []
      }
    }),

    /** replaces everything with the given tables object (used by restore + legacy import) */
    writeAll: t => run(async () => {
      for (const tbl of ['students', 'exams', 'batches', 'class_diary']) unwrap(await supabase.from(tbl).delete().neq('id', ZERO));
      await insertChunks('batches', t.batches || []);
      await insertChunks('students', t.students || []);
      await insertChunks('attendance', t.attendance || []);
      await insertChunks('exams', t.exams || []);
      await insertChunks('exam_results', t.exam_results || []);
      await insertChunks('fee_payments', t.fee_payments || []);
      await insertChunks('class_diary', t.class_diary || []);
      if (t.app_settings?.length) unwrap(await supabase.from('app_settings').upsert({ ...t.app_settings[0], owner_id: user.id }, { onConflict: 'owner_id' }));
      await reload();
    }, 'Data restored'),

    eraseAll: () => run(async () => {
      for (const tbl of ['students', 'exams', 'batches', 'class_diary']) unwrap(await supabase.from(tbl).delete().neq('id', ZERO));
      await reload();
    }, 'All data erased')
  };

  return <Ctx.Provider value={{ D, raw, loading, loadError, busy, user, ...actions }}>{children}</Ctx.Provider>;
}
