// Ekrandan bağımsız kurallar. Android sürümündeki Data.kt ile aynı davranır.
export const CLASSES = ['1TR', '2TR', '3TR', '1EN', '2EN', '3EN'];
export const EVENING = 17 * 60;
export const groupsOf = c => c.endsWith('TR') ? ['A', 'B', 'C', 'D'] : ['E1', 'E2'];
export const hm = m => `${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const dayOf = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5;
export const minOf = d => d.getHours() * 60 + d.getMinutes();
export const focusDay = d => dayOf(d) + (minOf(d) >= EVENING ? 1 : 0);
export const monday = d => d - (d + 3) % 7; // 1 Ocak 1970 perşembe
const F = {};
const fmt = (key, opt) => d => (F[key] ??= new Intl.DateTimeFormat('tr-TR', { ...opt, timeZone: 'UTC' })).format(d * 864e5);
export const fDay = fmt('a', { day: 'numeric' }), fMonth = fmt('b', { month: 'long' }), fWd = fmt('c', { weekday: 'long' }), fWds = fmt('d', { weekday: 'short' }), fMs = fmt('e', { month: 'short' }), fYear = fmt('f', { year: 'numeric' });
export const fDM = d => `${fDay(d)} ${fMonth(d)}`;
export const fFull = d => `${fDM(d)} ${fWd(d)}`;
export const relDay = (d, t) => d === t ? 'Bugün' : d === t + 1 ? 'Yarın' : fWd(d);
export const daysLeft = (d, t) => d - t > 1 ? `${d - t} gün` : relDay(d, t);
export const isLesson = i => i.kind !== 'F' && i.kind !== 'H';
export const label = i => ({ P: 'Pratik', A: 'Saha', K: 'Kongre' })[i.kind] || '';
/** alt: iki kaynak farklı başlangıç veriyorsa "13:00 ve 13:30"; start erken olan, end geç olandır. */
export const time = i => i.alt ? i.alt.replace(' ve ', ' veya ') : `${hm(i.start)}–${hm(i.end)}`;
export const UNSURE = 'Saati kesin değil, fakülteden doğrula';
const PRACTICAL = 'Gün boyu sürer. Kendi grubunun saatini fakülteden öğren.';
const inGroup = (g, s) => !s || !g || g.split('-').some(t => t.startsWith(s) || s.startsWith(t));

export function examTitle(kurul, name) {
  if (!kurul) return name;
  const b = kurul === 'YS' ? 'Yıl sonu' : kurul === 'BS' ? 'Bütünleme' : `${kurul}. kurul`;
  return `${b} ${name.toLocaleLowerCase('tr')} sınavı`;
}

export function parse(text, cls, group = '') {
  const all = [], exams = [], kurullar = [], weeks = new Map();
  for (const line of text.split('\n')) {
    const p = line.split('\t');
    if (p[0] === 'L') { if (inGroup(p[6], group)) all.push({ day: +p[1], start: +p[2], end: +p[3], kind: p[4], color: +p[5], group: p[6], count: +p[7], dept: p[8], short: p[9], topic: p[10], teacher: p[11], place: p[12], sev: 0, note: '' }); }
    else if (p[0] === 'X') exams.push({ day: +p[1], start: +p[2], end: +p[3], kind: 'X', color: 12, group: '', count: 1, dept: examTitle(p[4], p[5]), short: p[4] ? `Sınav ${p[5].toLocaleLowerCase('tr')}` : 'Sınav', topic: p[5] === 'Pratik' ? PRACTICAL : '', teacher: '', place: p[6], sev: +p[7], note: p[8], alt: p[9] || '' });
    else if (p[0] === 'K') kurullar.push({ no: +p[1], start: +p[2], end: +p[3], name: p[4] });
    else if (p[0] === 'W') weeks.set(+p[1], +p[2]);
  }
  const days = new Map();
  for (const i of [...all, ...exams].sort((a, b) => a.day - b.day || a.start - b.start || (a.group < b.group ? -1 : a.group > b.group ? 1 : 0)))
    days.has(i.day) ? days.get(i.day).push(i) : days.set(i.day, [i]);
  const keys = [...days.keys()], first = Math.min(...keys), last = Math.max(...keys);
  const day = d => days.get(d) || [], isSchool = d => day(d).some(isLesson);
  return {
    cls, group, exams, first, last, day, isSchool,
    holiday: d => { const l = day(d); return l.length && l.every(i => i.kind === 'H') ? l[0].dept : null; },
    nextSchool: d => { for (let x = Math.max(d + 1, first); x <= last; x++) if (isSchool(x)) return x; return null; },
    week: d => weeks.get(monday(d)),
    kurul: d => kurullar.find(k => d >= k.start && d <= k.end),
    nextExam: now => { const t = dayOf(now), m = minOf(now); return exams.find(e => e.day > t || e.day === t && e.end > m); },
  };
}

/** Aynı saatteki farklı grup dersleri tek ders saati sayılır. */
export function lessonHours(l) {
  const s = new Set();
  for (const i of l) if (isLesson(i) && i.kind !== 'X') for (let n = 0; n < i.count; n++) s.add((i.start / 60 | 0) + n);
  return s.size;
}
/** Zamanı kesişen dersleri (farklı gruplar) tek hücrede toplar. */
export function clusters(l) {
  const out = []; let end = -1;
  for (const i of l) { if (i.start < end) { out.at(-1).push(i); end = Math.max(end, i.end); } else { out.push([i]); end = i.end; } }
  return out;
}
