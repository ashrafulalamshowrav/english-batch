import { today } from './utils.js';

const uuid = () => crypto.randomUUID();

/** Converts a backup made by the old single-file offline app into the cloud tables format. */
export function isLegacy(o) {
  return o && Array.isArray(o.students) && o.att && Array.isArray(o.exams);
}

export function convertLegacy(old) {
  const idMap = {};
  const batchSet = new Set([...(old.set?.batches || [])]);
  const students = old.students.map(s => {
    const id = uuid();
    idMap[s.id] = id;
    batchSet.add(s.batch);
    return {
      id, code: String(s.id), name: s.name, institution: s.inst || null, class: s.cls || 'HSC',
      whatsapp: s.wa || null, guardian: s.gu || null, batch: s.batch, admission_date: s.adm || today(),
      status: s.status || 'Active',
      monthly_fee: s.fee === undefined || s.fee === null || s.fee === '' ? null : Number(s.fee),
      note: s.note || null
    };
  });

  const attendance = [];
  for (const k of Object.keys(old.att)) {
    const j = k.indexOf('|');
    const class_date = k.slice(0, j), batch = k.slice(j + 1);
    for (const sid of Object.keys(old.att[k])) {
      const v = old.att[k][sid];
      if (idMap[sid] && (v === 'P' || v === 'A')) attendance.push({ student_id: idMap[sid], batch, class_date, status: v });
    }
  }

  const exams = [], exam_results = [];
  for (const e of old.exams) {
    const id = uuid();
    batchSet.add(e.batch);
    exams.push({
      id, name: e.name, batch: e.batch, exam_date: e.date || today(), subject: e.subject || null,
      total_marks: Number(e.total) || 100, exam_type: e.type || 'Weekly', description: e.desc || null
    });
    for (const sid of Object.keys(e.marks || {})) {
      const m = e.marks[sid];
      if (!idMap[sid]) continue;
      exam_results.push({ exam_id: id, student_id: idMap[sid], taken: !!m.taken, marks: m.v === '' || m.v == null ? null : Number(m.v) });
    }
  }

  const fee_payments = [];
  for (const month of Object.keys(old.pay || {})) {
    for (const sid of Object.keys(old.pay[month])) {
      const r = old.pay[month][sid];
      if (idMap[sid] && r && r.paid) fee_payments.push({ student_id: idMap[sid], month, amount: Number(r.amt) || 0, paid_on: r.date || today() });
    }
  }

  const class_diary = [];
  for (const k of Object.keys(old.diary || {})) {
    const j = k.indexOf('|');
    class_diary.push({ class_date: k.slice(0, j), batch: k.slice(j + 1), topic: old.diary[k].topic || null, homework: old.diary[k].hw || null });
  }

  const s = old.set || {};
  const app_settings = [{
    app_name: s.app || 'Showrav Sir’s English Batch', teacher_name: s.teacher || '', default_class: s.dcls || 'HSC',
    default_batch: s.dbatch || '', default_fee: Number(s.fee) || 0, low_attendance: Number(s.low ?? 75),
    pass_mark: Number(s.pass ?? 33), grade_limits: s.gr || [80, 70, 60, 50, 40, 33],
    color_present: s.cg || '#1e8e3e', color_absent: s.cr || '#d93025'
  }];

  return {
    batches: [...batchSet].filter(Boolean).map(name => ({ name })),
    students, attendance, exams, exam_results, fee_payments, class_diary, app_settings
  };
}
