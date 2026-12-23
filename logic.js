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
/** Her ders saati bir karttır: 3 saatlik ders 3 kart olur. Aynı saatteki grup dersleri tek kartta toplanır. */
export function cards(l) {
  const m = new Map();
  for (const i of l) {
    const n = i.kind === 'X' ? 1 : i.count, regular = i.end - i.start === n * 60 - 10, step = regular ? 60 : (i.end - i.start) / n;
    for (let k = 0; k < n; k++) {
      const start = i.start + k * step, c = { ...i, start, end: n === 1 ? i.end : start + (regular ? 50 : step), no: k + 1, src: i };
      m.has(start) ? m.get(start).push(c) : m.set(start, [c]);
    }
  }
  return [...m.values()].sort((a, b) => a[0].start - b[0].start);
}
/** Art arda gelen aynı ders tek bloktur, saatleri satır satır durur: satır sayısı = ders saati. */
export function flow(l) {
  const out = [];
  for (const c of cards(l.filter(i => i.kind !== 'H'))) {
    const src = c.map(i => i.src), h = { start: c[0].start, end: Math.max(...c.map(i => i.end)) }, p = out.at(-1);
    if (p && p.src.length === src.length && src.every(s => p.src.includes(s))) { p.hours.push(h); p.end = h.end; }
    else out.push({ src, hours: [h], start: h.start, end: h.end });
  }
  return out;
}
export const dur = m => m < 60 ? `${m} dk` : `${m / 60 | 0} sa${m % 60 ? ` ${m % 60} dk` : ''}`;
/** Günün öne çıkan dersi: şimdiki, yoksa sıradaki. Saati kesin olmayan ya da gün boyu süren sınav için kalan süre söylenmez. */
export function focus(l, today, t) {
  const all = flow(l), real = all.filter(b => isLesson(b.src[0])), exam = b => b.src[0].kind === 'X';
  if (!today) { const b = real.find(exam) || real[0]; return { b, tag: exam(b) ? 'Sınav' : 'İlk ders', next: exam(b) ? null : real[1] }; }
  const live = real.find(b => !exam(b) && b.hours.some(h => t >= h.start && t < h.end));
  if (live) { const h = live.hours.find(h => t >= h.start && t < h.end); return { b: live, live: true, tag: 'Şimdi', left: `${dur(h.end - t)} kaldı`, done: (t - h.start) / (h.end - h.start), next: real.find(b => b.start > live.start && b.end > t) }; }
  const b = real.find(b => b.end > t); if (!b) return null;
  const next = real.find(x => x.start > b.start);
  if (exam(b)) return { b, tag: 'Bugün sınav', left: b.src[0].alt || t >= b.start ? '' : `${dur(b.start - t)} sonra`, next };
  const at = b.hours.find(h => h.start > t).start; return { b, at, tag: b.start < t ? 'Devamı' : 'Sıradaki', left: `${dur(at - t)} sonra`, next };
}
/** Zamanı kesişen dersleri (farklı gruplar) tek hücrede toplar. */
export function clusters(l) {
  const out = []; let end = -1;
  for (const i of l) { if (i.start < end) { out.at(-1).push(i); end = Math.max(end, i.end); } else { out.push([i]); end = i.end; } }
  return out;
}
