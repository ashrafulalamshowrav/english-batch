import { round1 } from './utils.js';

export const stu = (D, id) => D.students.find(s => s.id === id);

/** attendance totals for a student; f(date,batch) optionally filters the class sessions */
export function attStat(D, id, f) {
  let p = 0, a = 0;
  for (const r of D.attDays) {
    if (f && !f(r.date, r.batch)) continue;
    const v = r.marks[id];
    if (v === 'P') p++; else if (v === 'A') a++;
  }
  const t = p + a;
  return { p, a, t, pc: t ? round1((p / t) * 100) : null };
}

export function batchAtt(D, batch, month) {
  let p = 0, t = 0, cl = 0;
  for (const r of D.attDays) {
    if (r.batch !== batch || (month && !r.date.startsWith(month))) continue;
    cl++;
    for (const v of Object.values(r.marks)) { t++; if (v === 'P') p++; }
  }
  return { pc: t ? round1((p / t) * 100) : 0, cl };
}

export function examStat(D, id, f) {
  const s = stu(D, id);
  let taken = 0, sum = 0, ex = 0;
  for (const e of D.exams) {
    if (f && !f(e)) continue;
    const m = e.marks[id];
    if (m !== undefined || e.batch === s?.batch) ex++;
    if (m && m.taken) { taken++; sum += (m.v / e.total_marks) * 100; }
  }
  return { taken, ex, missed: Math.max(ex - taken, 0), avg: taken ? round1(sum / taken) : null };
}

export function examStats(D, e) {
  const list = D.students.filter(s => s.batch === e.batch && (s.status === 'Active' || e.marks[s.id] !== undefined));
  const nums = list.map(s => e.marks[s.id]).filter(m => m && m.taken).map(m => m.v);
  const pass = D.settings.pass_mark;
  return {
    list, total: list.length, taken: nums.length, not: list.length - nums.length,
    hi: nums.length ? Math.max(...nums) : null,
    lo: nums.length ? Math.min(...nums) : null,
    avg: nums.length ? round1(nums.reduce((a, b) => a + b, 0) / nums.length) : null,
    pass: nums.length ? Math.round((nums.filter(x => (x / e.total_marks) * 100 >= pass).length / nums.length) * 100) : null
  };
}

export const feeOf = (D, s) => (s.monthly_fee != null ? Number(s.monthly_fee) : Number(D.settings.default_fee || 0));
export const paid = (D, id, m) => D.pay[m]?.[id] || null;
export const feeList = (D, m) =>
  D.students.filter(s => (s.admission_date || '').slice(0, 7) <= m && (s.status === 'Active' || paid(D, s.id, m)));
export const dueList = (D, m) => feeList(D, m).filter(s => !paid(D, s.id, m));

export function trend(D, id) {
  const v = D.exams
    .filter(e => e.marks[id]?.taken)
    .sort((a, b) => a.exam_date.localeCompare(b.exam_date))
    .map(e => (e.marks[id].v / e.total_marks) * 100);
  if (v.length < 2) return '-';
  const d = v[v.length - 1] - v[v.length - 2];
  return d > 0 ? '▲ +' + Math.round(d) : d < 0 ? '▼ ' + Math.round(d) : '=';
}
