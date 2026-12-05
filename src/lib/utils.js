export const CLASSES = ['SSC', 'HSC', 'Class 9', 'Class 10', 'Class 11', 'Class 12', 'Other'];
export const EXAM_TYPES = ['Weekly', 'Monthly', 'Model Test', 'Special Test'];
export const GRADES = ['A+', 'A', 'A-', 'B', 'C', 'D'];
export const DEFAULT_LIMITS = [80, 70, 60, 50, 40, 33];
export const DEFAULT_SETTINGS = {
  app_name: 'Showrav Sir’s English Batch',
  teacher_name: 'Showrav Sir',
  default_class: 'HSC',
  default_batch: '',
  default_fee: 0,
  low_attendance: 75,
  pass_mark: 33,
  grade_limits: DEFAULT_LIMITS,
  color_present: '#1e8e3e',
  color_absent: '#d93025',
  pin_hash: ''
};

const pad = n => String(n).padStart(2, '0');
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const thisMonth = () => today().slice(0, 7);
export const round1 = n => Math.round(n * 10) / 10;

export const gradeOf = (p, lim = DEFAULT_LIMITS) => {
  for (let i = 0; i < 6; i++) if (p >= lim[i]) return GRADES[i];
  return 'F';
};

export const phoneOk = v => !v || /^(\+?88)?01\d{9}$/.test(String(v).replace(/[\s-]/g, ''));

export function waLink(n, msg) {
  let d = String(n || '').replace(/\D/g, '');
  if (d.startsWith('01')) d = '88' + d;
  return 'https://wa.me/' + d + (msg ? '?text=' + encodeURIComponent(msg) : '');
}

export function weekStart(dateStr) {
  const x = new Date(dateStr + 'T00:00:00');
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}

const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
export const toCSV = rows => rows.map(r => r.map(q).join(',')).join('\n');

export function parseCSV(text) {
  const out = [];
  let row = [], cell = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else inQ = false; }
      else cell += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some(x => x.trim())) out.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some(x => x.trim())) out.push(row);
  return out;
}

export function download(name, text, type = 'text/plain') {
  const bom = type.includes('csv') ? '\ufeff' : '';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bom + text], { type: type + ';charset=utf-8' }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}

export async function sha256(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export const friendly = e => {
  const m = (e && (e.message || e.error_description)) || String(e);
  if (/duplicate key/i.test(m)) return 'This record already exists.';
  if (/row-level security/i.test(m)) return 'Permission denied. Please sign in again.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'No internet connection. Please try again.';
  return m;
};
