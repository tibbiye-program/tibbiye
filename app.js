import * as L from './logic.js';
const $ = s => document.querySelector(s), app = $('#app'), sheet = $('#sheet');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* gizli sekme */ } } };
const ico = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const I = { day: 'M5 4h14v4H5zM5 11h14v3H5zM5 17h14v3H5z', week: 'M4 5h16v15H4zM4 10h16M9.3 10v10M14.7 10v10M8 3v3M16 3v3', exam: 'M6 3h9l4 4v14H6zM9 13l2.2 2.2 4-4.4', l: 'M15 5l-7 7 7 7', r: 'M9 5l7 7-7 7', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M13 7a2 2 0 104 0 2 2 0 10-4 0M7 17a2 2 0 104 0 2 2 0 10-4 0', x: 'M6 6l12 12M18 6L6 18' };
// ?an=2026-12-24T10:32 yalnızca bu bilgisayardaki denemeler içindir
const fake = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('an');
const clock = () => fake ? new Date(fake) : new Date();
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;

const st = { tab: 0, shown: null, auto: null, page: null, list: false, past: false, tip: ios && !standalone && !store.get('tip') };
let plan = null, now = clock(), refs = [], text = '';
const NOTICE = 'Resmî fakülte uygulaması değildir. Sınav saatlerini fakülte duyurusundan doğrula.';
// Sınav satırındaki uyarı: saat çelişkisi kısa yazılır, ayrıntısı panelde
const alarm = e => e.alt ? `${L.UNSURE}` : e.sev === 2 ? e.note : '';
const ref = v => refs.push(v) - 1;

async function load(cls, grp) {
  if (!text || plan?.cls !== cls) {
    const r = await fetch(`data/${cls}.txt`);
    if (!r.ok) throw Error(r.status);
    text = await r.text();
  }
  plan = L.parse(text, cls, grp); st.page = null;
}

const seg = (act, o, sel) => `<div class="seg">${o.map((s, i) => `<button data-a="${act}" data-v="${i}" aria-pressed="${i === sel}">${s}</button>`).join('')}</div>`;

function render() {
  refs = refs.slice(0, 0); now = clock();
  if (!plan) return welcome();
  const old = $('main'), keep = old?.dataset.k === String(st.tab) ? ($('.wl') || old).scrollTop : 0;
  const t = L.dayOf(now), tabs = [['day', 'Günlük'], ['week', 'Haftalık'], ['exam', 'Sınavlar']];
  app.innerHTML = `<header><div id="clock">${L.hm(L.minOf(now))}</div><div id="date"><b>${L.fDM(t)}</b><span class="dim">${L.fWd(t)}</span></div>
<button class="gear" data-a="settings" aria-label="Ayarlar, ${plan.cls} ${plan.group}">${plan.cls} ${plan.group}${ico(I.gear)}</button></header>
${st.tip ? `<div class="tip"><div>Uygulama gibi kullanmak için <b>Paylaş</b> düğmesine, sonra <b>Ana Ekrana Ekle</b>'ye dokun.</div><button class="ib" data-a="tip" aria-label="Kapat">${ico(I.x)}</button></div>` : ''}
<main data-k="${st.tab}" class="${st.tab === 1 ? 'week' : ''}">${[dayView, weekView, examView][st.tab]()}</main>
<nav>${tabs.map(([i, n], k) => `<button data-a="tab" data-v="${k}" ${k === st.tab ? 'aria-current="page"' : ''}>${ico(I[i])}${n}</button>`).join('')}</nav>`;
  if (keep) ($('.wl') || $('main')).scrollTop = keep;
  fit();
}

// ---------- Günlük ----------
function dayView() {
  const t = L.dayOf(now), auto = L.focusDay(now);
  if (st.auto !== auto) { st.auto = auto; st.shown = auto; }
  const d = st.shown;
  let h = `<div class="top"><div><h1>${L.relDay(d, t)}</h1><p class="dim">${L.fFull(d)}</p></div>${seg('shown', ['Bugün', 'Yarın'], d - t)}</div>`;
  if (plan.isSchool(d)) return h + summary(d) + blocks(d);
  const n = plan.nextSchool(d);
  h += `<div class="rest"><h2>${esc(plan.holiday(d) || (plan.day(d).some(i => i.kind === 'F') ? 'Yalnızca bağımsız çalışma' : 'Ders yok'))}</h2>${n === null ? 'Bu eğitim yılında başka ders ya da sınav yok.' : ''}</div>`;
  if (n !== null) h += `<p class="dim" style="padding-left:4px;font-size:14px">${plan.day(n).filter(L.isLesson).every(i => i.kind === 'X') ? 'Sıradaki sınav günü' : 'Sıradaki ders günü'}</p><h2 style="padding-left:4px">${L.fFull(n)}</h2>` + summary(n) + blocks(n);
  return h;
}
function summary(d) {
  const l = plan.day(d).filter(L.isLesson), n = L.lessonHours(l), k = plan.kurul(d), e = plan.nextExam(now), t = L.dayOf(now);
  const r = `${L.hm(l[0].start)}–${L.hm(Math.max(...l.map(i => i.end)))}`;
  return `<div class="sum"><b>${n ? `${n} ders saati, ${r}` : l.some(i => i.alt) ? 'Sınav günü, saati kesin değil' : `Sınav günü, ${r}`}</b>${k ? `<div class="dim">${k.no}. kurul: ${esc(k.name)}</div>` : ''}${e ? `<div class="warn">${esc(e.dept)} ${e.day - t > 1 ? `${e.day - t} gün sonra` : L.relDay(e.day, t).toLocaleLowerCase('tr')}</div>` : ''}</div>`;
}
function blocks(d) {
  const l = plan.day(d).filter(i => i.kind !== 'H'), t = L.minOf(now), today = d === L.dayOf(now), old = d < L.dayOf(now);
  return l.map((i, n) => {
    const p = l[n - 1], q = l[n + 1], gap = p && i.start - p.end > 20, F = i.kind === 'F';
    const live = today && !i.alt && t >= i.start && t < i.end, past = old || today && i.end <= t;
    const h = F ? 46 : Math.min(190, Math.max(78, (i.end - i.start) * .92));
    const tags = [L.label(i), i.group && `${i.group} grubu`].filter(Boolean).join(', ');
    return `${gap ? `<div class="gap dim">${i.alt || p.alt ? '' : `${i.start - p.end} dakika ara`}</div>` : ''}<div class="row ${past ? 'past' : ''} ${live ? 'live' : ''} ${!p || gap ? 'first' : ''} ${!q || q.start - i.end > 20 ? 'last' : ''}">
<div class="t">${i.alt ? `<div><b>${i.alt.slice(0, 5)}</b>veya<b>${i.alt.slice(-5)}</b></div>` : `<b>${p?.start === i.start ? '' : L.hm(i.start)}</b>${F ? '' : L.hm(i.end)}`}</div>
<button class="blk ${i.kind} ${F ? '' : 'c' + i.color}" style="min-height:${h}px" data-a="open" data-v="${ref([i])}"><span><strong>${esc(i.dept)}</strong><span class="tp">${esc(i.topic)}</span>${i.alt ? `<b class="un">${L.UNSURE}</b>` : ''}${i.note ? `<span style="font-size:13px;font-weight:${i.sev === 2 && !i.alt ? 700 : 400}">${esc(i.note)}</span>` : ''}</span>
${F ? '' : `<span class="ft"><span>${live ? `<b>Şu an, ${i.end - t} dk kaldı</b>` : esc(i.teacher)}</span>${tags ? `<span class="chip">${esc(tags)}</span>` : ''}${i.place ? `<span class="chip">${esc(i.place)}</span>` : ''}</span>`}${live && !F ? `<span class="bar"><i style="width:${(t - i.start) / (i.end - i.start) * 100}%"></i></span>` : ''}</button></div>`;
  }).join('');
}

// ---------- Haftalık ----------
const pages = () => { const w0 = L.monday(plan.first), n = (L.monday(plan.last) - w0) / 7 + 1, f = L.focusDay(now); return { w0, n, cur: Math.min(n - 1, Math.max(0, (L.monday(f) - w0) / 7 + (f - L.monday(f) >= 5 ? 1 : 0))) }; };
function weekView() {
  const { w0, n, cur } = pages(); if (st.page === null) st.page = cur;
  const m = w0 + st.page * 7, k = plan.kurul(m), w = plan.week(m), same = L.fMonth(m) === L.fMonth(m + 4);
  return `<div class="top" style="padding:0 16px 0 20px"><div><h1>${w ? `${w}. hafta` : 'Sınav dönemi'}</h1><p class="dim" style="font-size:14px">${same ? L.fDay(m) : L.fDM(m)}–${L.fDM(m + 4)} ${L.fYear(m + 4)}</p></div>${seg('list', ['Tablo', 'Liste'], +st.list)}</div>
<div class="wk"><button class="ib" data-a="page" data-v="-1" aria-label="Önceki hafta" ${st.page ? '' : 'disabled'}>${ico(I.l)}</button><div class="dim">${st.page !== cur ? '<button class="link" data-a="cur">Güncel haftaya dön</button>' : k ? `${k.no}. kurul: ${esc(k.name)}` : ''}</div><button class="ib" data-a="page" data-v="1" aria-label="Sonraki hafta" ${st.page < n - 1 ? '' : 'disabled'}>${ico(I.r)}</button></div>${st.list ? weekList(m) : weekGrid(m)}`;
}
function weekList(m) {
  let h = '<div class="wl">';
  for (let d = m; d < m + 7; d++) {
    const any = plan.day(d).some(i => i.kind !== 'H'); if (d > m + 4 && !any) continue;
    h += `<h2>${L.fWd(d)} <small>${L.fDM(d)}</small></h2>${any ? blocks(d) : `<p class="dim" style="padding-left:4px">${esc(plan.holiday(d) || 'Ders yok')}</p>`}`;
  }
  return h + '</div>';
}
function weekGrid(m) {
  const t = L.dayOf(now), T0 = 480, S = 540, pc = v => (v / S * 100).toFixed(3) + '%', mn = L.minOf(now);
  let h = '<div class="heads"><i></i>', g = '<div class="grid"><div class="col dim">';
  for (let x = 8; x < 17; x++) g += `<span style="top:calc(${pc(x * 60 - T0)}${x === 8 ? ' + 8px' : ''})">${String(x).padStart(2, '0')}</span>`;
  g += '</div>';
  for (let d = m; d < m + 5; d++) {
    h += `<div class="dim ${d === t ? 'now' : ''}">${L.fWds(d)}<b>${L.fDay(d)}</b></div>`; g += '<div class="col">';
    const hol = plan.holiday(d); if (hol) g += `<div class="hol" data-fit>${esc(hol)}</div>`;
    for (const c of L.clusters(plan.day(d).filter(i => i.kind !== 'H'))) {
      const i = c[0], M = c.length > 1, a = i.start, b = Math.max(...c.map(x => x.end)), F = i.kind === 'F';
      g += `<button class="cell ${M ? 'M' : F ? 'F' : `c${i.color} ${i.kind}`}" data-fit style="top:${pc(a - T0)};height:calc(${pc(Math.min(b + 8, 1020) - a)} - 3px)" data-a="open" data-v="${ref(c)}" aria-label="${M ? L.hm(a) : L.time(i)} ${esc(c.map(x => x.dept).join(', '))}${i.alt ? `. ${L.UNSURE}` : ''}">${M ? 'Grup dersleri' : F ? 'Serbest' : esc(i.short)}${!M && i.kind === 'P' ? '<small>Pratik</small>' : ''}${!M && i.alt ? '<small>Saati doğrula</small>' : ''}${M ? `<span class="st">${[...new Set(c.map(x => x.color))].map(x => `<i class="c${x}"></i>`).join('')}</span>` : ''}</button>`;
    }
    if (d === t && mn >= T0 && mn < T0 + S) g += `<div class="nowl" style="top:${pc(mn - T0)}"></div>`;
    g += '</div>';
  }
  return h + '</div>' + g + '</div>';
}
// Kelimeler ortadan bölünmesin: en uzun kelime sığana dek yazıyı küçült
const ctx = document.createElement('canvas').getContext('2d');
function fit() {
  const els = document.querySelectorAll('[data-fit]'); if (!els.length) return;
  const room = els[0].clientWidth - 8; ctx.font = '600 12px ' + getComputedStyle(document.body).fontFamily;
  for (const e of els) { const w = Math.max(...e.firstChild.textContent.split(' ').map(s => ctx.measureText(s).width)); e.style.fontSize = Math.max(7.5, 12 * Math.min(1, room / w)).toFixed(1) + 'px'; }
}

// ---------- Sınavlar ----------
function examView() {
  const e = plan.nextExam(now), t = L.dayOf(now), n = e ? plan.exams.indexOf(e) : plan.exams.length, k = plan.kurul(t);
  let h = `<p class="note">${NOTICE} Program tarihi: 20 Ağustos 2026.</p>`;
  h += e ? `<button class="hero" data-a="open" data-v="${ref([e])}"><big>${L.daysLeft(e.day, t)}</big><strong>${esc(e.dept)}</strong>${L.fFull(e.day)}, ${L.time(e)}<br>${esc(e.place)}${e.topic ? `<br>${esc(e.topic)}` : ''}${alarm(e) ? `<br><b>${esc(alarm(e))}</b>` : ''}${k ? `<span class="bar" style="display:block"><i style="width:${(t - k.start + 1) / (k.end - k.start + 1) * 100}%"></i></span><small>${k.no}. kurulun ${t - k.start + 1}. günü, toplam ${k.end - k.start + 1} gün</small>` : ''}</button><a class="btn q" href="data/${plan.cls}.ics" target="_blank" rel="noopener">Tüm sınavları takvime ekle</a><p class="hint">Program değişirse takvimine eklediklerin kendiliğinden güncellenmez.</p>` : '<div class="hero"><h2>Bu yılın sınavları bitti</h2></div>';
  h += rows(plan.exams.slice(n), t, false);
  if (n) h += `<button class="link" data-a="past" style="margin-top:12px">${st.past ? 'Geçen sınavları gizle' : `Geçen ${n} sınavı göster`}</button>${st.past ? rows(plan.exams.slice(0, n), t, true) : ''}`;
  return h;
}
const rows = (l, t, old) => l.map((e, i) => {
  const p = l[i - 1], my = d => `${L.fMonth(d)} ${L.fYear(d)}`;
  return `${!p || my(p.day) !== my(e.day) ? `<h3>${my(e.day)}</h3>` : ''}<button class="ex ${old ? 'past' : ''}" data-a="open" data-v="${ref([e])}"><span class="d">${p?.day === e.day ? '' : `<b>${L.fDay(e.day)}</b>${L.fWds(e.day)}`}</span><i></i><span class="n"><b>${esc(e.dept)}</b><span class="dim">${L.time(e)}${e.place ? `, ${esc(e.place)}` : ''}</span>${!old && alarm(e) ? `<span class="warn">${esc(alarm(e))}</span>` : ''}</span>${old ? '' : `<span class="l">${L.daysLeft(e.day, t)}</span>`}</button>`;
}).join('');

// ---------- Paneller ----------
const open = h => { sheet.innerHTML = `<div class="in"><button class="ib x" data-a="close" aria-label="Kapat">${ico(I.x)}</button>${h}</div>`; if (!sheet.open) sheet.showModal(); };
function detail(l) {
  const i = l[0]; let h = `<p class="dim" style="font-size:14px">${L.fFull(i.day)}</p>`;
  for (const x of l) h += `<div class="it"><i class="c${x.color}"></i><div><strong>${esc(x.dept)}</strong><b>${[L.time(x), L.label(x), x.group && `${x.group} grubu`].filter(Boolean).map(esc).join(', ')}</b>${x.topic ? `<p>${esc(x.topic)}</p>` : ''}${x.teacher ? `<p class="dim">${esc(x.teacher)}</p>` : ''}${x.place ? `<div class="dim">${esc(x.place)}</div>` : ''}${x.alt ? `<p class="warn">${L.UNSURE}.</p>` : ''}${x.note ? `<p class="warn">${esc(x.note)}</p>` : ''}</div></div>`;
  if (l.length === 1 && L.isLesson(i) && i.kind !== 'X') {
    const nx = []; for (let d = Math.max(i.day, L.dayOf(now) - 1) + 1; d <= plan.last && nx.length < 4; d++) nx.push(...plan.day(d).filter(x => x.dept === i.dept));
    if (nx.length) h += `<h3 style="font-size:16px;margin:22px 0 4px">Sonraki ${esc(i.dept)} dersleri</h3>` + nx.slice(0, 4).map(x => `<div class="nx"><b>${L.fDay(x.day)} ${L.fMs(x.day)}<br>${L.hm(x.start)}</b><span class="dim">${esc(x.topic || x.dept)}</span></div>`).join('');
  }
  open(h);
}
const picker = (c, g) => [['TR', 'Türkçe Tıp'], ['EN', 'İngilizce Tıp']].map(([k, n]) => `<p class="lb">${n}</p><div class="pick">${[1, 2, 3].map(x => `<button data-a="cls" data-v="${x + k}" aria-pressed="${c === x + k}">${x}. sınıf</button>`).join('')}</div>`).join('')
  + (c ? `<p class="lb">Uygulama grubun</p><div class="pick">${['', ...L.groupsOf(c)].map(x => `<button data-a="grp" data-v="${x}" aria-pressed="${g === x}">${x || 'Hepsi'}</button>`).join('')}</div><p class="hint">Grubunu seçersen diğer grupların pratikleri gizlenir.</p>` : '');
const settings = () => open(`<h2>Ayarlar</h2>${picker(plan.cls, plan.group)}<p class="hint" style="margin-top:20px">Kaynak: fakültenin 20.08.2026 tarihli ders programı. Fakülte programı değiştirirse site kendiliğinden değişmez.</p><p class="hint">${NOTICE}</p><p class="hint">Sürüm 1.1, 23.12.2026</p>`);
const w = { cls: '', grp: '' };
function welcome() {
  app.innerHTML = `<div class="wel"><div class="strip">${[0, 3, 12, 1, 5, 4, 2].map(c => `<i class="c${c}"></i>`).join('')}</div><h1>Hangi sınıftasın?</h1><p class="dim" style="margin:6px 0 8px">2026–2027 programın buna göre açılır. Sonradan ayarlardan değiştirebilirsin.</p>${picker(w.cls, w.grp)}<p class="note" style="margin:16px 0 0">${NOTICE}</p><button class="btn" data-a="start" ${w.cls ? '' : 'disabled'}>Programı aç</button></div>`;
}
const fail = () => open('<h2>Program yüklenemedi</h2><p style="margin-top:8px">İnternet bağlantını kontrol edip yeniden dene.</p><button class="btn" data-a="reload">Yeniden dene</button>');
async function choose(c, g) {
  try { await load(c, g); store.set('cls', c); store.set('grp', g); render(); return true; } catch { fail(); return false; }
}
const move = n => { const { n: max } = pages(); st.page = Math.min(max - 1, Math.max(0, st.page + n)); render(); };

const act = {
  tab: v => { st.tab = +v; render(); }, shown: v => { st.shown = L.dayOf(now) + +v; render(); }, list: v => { st.list = v === '1'; render(); },
  page: v => move(+v), cur: () => { st.page = null; render(); }, past: () => { st.past = !st.past; render(); }, open: v => detail(refs[v]),
  settings, close: () => sheet.close(), reload: () => location.reload(), tip: () => { st.tip = false; store.set('tip', '1'); render(); },
  cls: async v => { if (!plan) { w.cls = v; w.grp = ''; render(); } else if (v !== plan.cls && await choose(v, '')) settings(); },
  grp: async v => { if (!plan) { w.grp = v; render(); } else if (await choose(plan.cls, v)) settings(); },
  start: () => choose(w.cls, w.grp),
};
document.addEventListener('click', e => { if (e.target === sheet) return sheet.close(); const b = e.target.closest('[data-a]'); if (b) act[b.dataset.a](b.dataset.v); });
let sx = 0, sy = 0;
app.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
app.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (plan && st.tab === 1 && sx > 24 && Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) move(dx < 0 ? 1 : -1); }, { passive: true });
addEventListener('resize', fit);

// Dakika başında bir kez yenilenir; ekran kapalıyken durur
let timer; const tick = () => { clearTimeout(timer); if (document.hidden) return; if (plan) render(); timer = setTimeout(tick, 60000 - Date.now() % 60000 + 30); };
document.addEventListener('visibilitychange', tick);

const c0 = store.get('cls');
if (L.CLASSES.includes(c0)) await choose(c0, store.get('grp') || ''); else render();
tick();

if ('serviceWorker' in navigator) {
  // Yeni sürüm sessizce geçer: sayfa yeni açıldıysa ve dokunulmadıysa hemen, kullanılıyorsa uygulamadan çıkınca
  const had = !!navigator.serviceWorker.controller; let touched = false, gone = false;
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { touched = true; }, { once: true, capture: true });
  const swap = () => { if (!gone) { gone = true; location.reload(); } };
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!had) return;
    if (document.hidden || !touched && performance.now() < 15000) swap(); else document.addEventListener('visibilitychange', swap);
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => { let last = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 36e5) { last = Date.now(); r.update().catch(() => {}); } }); }).catch(() => {});
}
