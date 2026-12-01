'use strict';
const KEY = 'ingdefter.v1';
const app = document.getElementById('app');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s ?? '').toLowerCase().replace(/_/g, ' ').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').trim();
const show = s => esc(String(s).replace(/_/g, ' '));
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const day = (add = 0) => { const d = new Date(); d.setDate(d.getDate() + add); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const byName = (a, b) => a.localeCompare(b, 'tr', {numeric: true});

/* ---------- veri ---------- */
function sample() {
  const t = (w, tr, f = '') => ({w, tr, s: f.includes('s'), v: f.includes('v'), b: f.includes('b'), m: f.includes('m')});
  const p = (en, tr) => ({en, tr});
  return {
    notes: [{id: 'ornek-not', title: 'Örnek not (silebilirsiniz)', stage: '1. Etap', date: day(), updated: Date.now(), blocks: [{id: uid(),
      tokens: [t('Regular', 'düzenli', 's'), t('practice', 'pratik, alıştırma', 's'), t('improves', 'geliştirir', 'v'), t('your', 'senin'), t('language', 'dil', 'm'), t('skills', 'beceriler', 'm'), t('significantly.', 'önemli ölçüde', 'b')],
      tr: 'Düzenli pratik, dil becerilerini önemli ölçüde geliştirir.', memo: '',
      words: [
        {en: 'improve', tr: 'geliştirmek', syn: [p('enhance', 'artırmak'), p('develop', 'geliştirmek')], rel: [p('improvement', 'gelişme')]},
        {en: 'significantly', tr: 'önemli ölçüde', syn: [p('considerably', 'hatırı sayılır ölçüde')], rel: [p('significant', 'önemli')]},
        {en: 'regular', tr: 'düzenli', syn: [p('consistent', 'istikrarlı')], rel: [p('regularly', 'düzenli olarak')]}
      ]}]}],
    decks: [{id: 'ornek-deste', name: '1. Gün (örnek)', updated: Date.now(), words: [
      ['achieve', 'başarmak', 'accomplish: başarmak, attain: elde etmek', 'She worked hard to achieve her goal.', 'Hedefine ulaşmak için çok çalıştı.'],
      ['require', 'gerektirmek', 'need: ihtiyaç duymak, demand: talep etmek', 'This job requires patience.', 'Bu iş sabır gerektirir.'],
      ['increase', 'artmak, artırmak', 'rise: yükselmek, grow: büyümek', 'Prices increase every year.', 'Fiyatlar her yıl artar.'],
      ['rapid', 'hızlı', 'fast: hızlı, swift: süratli', 'The city saw rapid growth.', 'Şehir hızlı bir büyüme yaşadı.']
    ].map(([en, tr, syn, ctx, ctxTr]) => ({id: uid(), en, tr, syn, ctx, ctxTr, box: 0, due: day(), wrong: 0}))}]
  };
}
const list = v => Array.isArray(v) ? v : [];
const DEFAULTS = {every: '1, 3, 7, 14, 30', knowTimes: 2, missTimes: 3};
function cleanLog(log) {
  const out = {};
  for (const [d, v] of Object.entries(log || {})) if (isDate(d) && v) out[d] = {answers: +v.answers || 0, wrong: +v.wrong || 0, reps: +v.reps || 0};
  return out;
}
function cleanMiss(miss) {
  const out = {};
  for (const [k, v] of Object.entries(miss || {})) if (v && k !== '__proto__') out[k] = {en: str(v.en), tr: str(v.tr), n: +v.n || 0};
  return out;
}
const addDays = (date, n) => { const [y, m, d] = (date || day()).split('-').map(Number); const x = new Date(y, m - 1, d + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const intervals = every => String(every).split(/[^0-9]+/).map(Number).filter(n => n > 0 && n <= 3650);
const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v);
function cleanRep(r, base, every) {
  if (r) return {count: Math.max(0, +r.count || 0), last: isDate(r.last) ? r.last : '', next: isDate(r.next) ? r.next : '', every: str(r.every), updated: +r.updated || 0};
  const first = intervals(every)[0];
  return {count: 0, last: '', next: first ? addDays(base, first) : '', every: '', updated: 0};
}
const between = (v, lo, hi, def) => Number.isFinite(+v) && +v >= lo && +v <= hi ? Math.round(+v) : def;
const str = v => typeof v === 'string' ? v : '';
const safeId = v => typeof v === 'string' && v !== 'undefined' && /^[\w-]+$/.test(v) ? v : uid();
const pairs = v => list(v).map(p => ({en: str(p.en), tr: str(p.tr)}));
function clean(d) {
  const set = d.settings || {};
  const settings = {every: typeof set.every === 'string' ? set.every : DEFAULTS.every, knowTimes: between(set.knowTimes, 1, 5, 2), missTimes: between(set.missTimes, 1, 6, 3),
    backupDays: between(set.backupDays, 0, 60, 7), calTime: /^\d{2}:\d{2}$/.test(set.calTime) ? set.calTime : '19:00'};
  const marks = {};
  for (const [k, m] of Object.entries(d.marks || {})) if (m && k !== '__proto__') marks[k] = {on: !!m.on, updated: +m.updated || 0, en: str(m.en), tr: str(m.tr), syn: str(m.syn), ctx: str(m.ctx), ctxTr: str(m.ctxTr)};
  return {settings, marks, log: cleanLog(d.log), miss: cleanMiss(d.miss), firstUse: +d.firstUse || Date.now(), lastBackup: +d.lastBackup || 0,
    notes: list(d.notes).map(n => ({id: safeId(n.id), title: str(n.title), stage: str(n.stage), date: str(n.date), updated: +n.updated || 0,
      rep: cleanRep(n.rep, isDate(n.date) ? n.date : day(), settings.every),
      blocks: list(n.blocks).map(b => ({id: safeId(b.id), tr: str(b.tr), memo: str(b.memo),
        trTokens: tokenize(str(b.tr), list(b.trTokens).map(t => ({w: str(t.w), tr: '', s: !!t.s, v: !!t.v, b: !!t.b, m: !!t.m}))),
        tokens: list(b.tokens).map(t => ({w: str(t.w), tr: str(t.tr), s: !!t.s, v: !!t.v, b: !!t.b, m: !!t.m})),
        words: list(b.words).map(w => ({id: safeId(w.id), en: str(w.en), tr: str(w.tr), syn: pairs(w.syn), rel: pairs(w.rel)}))}))})),
    decks: list(d.decks).map(k => ({id: safeId(k.id), name: str(k.name), updated: +k.updated || 0,
      rep: cleanRep(k.rep, day(), settings.every),
      words: list(k.words).map(w => ({id: safeId(w.id), en: str(w.en), tr: str(w.tr), syn: str(w.syn), ctx: str(w.ctx), ctxTr: str(w.ctxTr),
        box: +w.box || 0, due: str(w.due) || day(), wrong: +w.wrong || 0, right: +w.right || 0,
        seen: w.seen !== undefined ? +w.seen || 0 : (+w.wrong > 0 || +w.box > 0 ? 1 : 0), studied: +w.studied || 0}))}))
  };
}
let db, locked = false;
try {
  const raw = localStorage.getItem(KEY);
  db = clean(raw ? JSON.parse(raw) : sample());
} catch (e) { db = clean(sample()); locked = true; }
function save() {
  if (locked) return toast('Kayıtlı veri okunamadı; üzerine yazmamak için kaydetme kapalı.');
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { toast('KAYDEDİLEMEDİ! Tarayıcı depolaması dolu veya kapalı. Yedek alın.'); }
}
const touch = o => { o.updated = Date.now(); save(); };
if (!locked) save();

/* ---------- yardımcılar ---------- */
let toastTimer;
function toast(msg, actionText, action) {
  const el = document.getElementById('toast'); el.textContent = msg;
  if (action) { const b = document.createElement('button'); b.className = 'small'; b.textContent = actionText; b.onclick = () => { el.hidden = true; action(); }; el.append(' ', b); }
  el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => el.hidden = true, action ? 6000 : 3500);
}
const modal = document.getElementById('modal');
function openModal(html) { modal.innerHTML = `<div>${html}</div>`; modal.hidden = false; return modal.firstChild; }
const closeModal = () => { modal.hidden = true; modal.innerHTML = ''; };
modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
// <form> gönderimi bazı önizleme ekranlarında engellendiği için düğme + Enter kullanılır
function onSubmit(box, button, fn) {
  button.onclick = fn;
  box.onkeydown = e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && !e.isComposing) { e.preventDefault(); fn(); } };
}
function ask(title, fields, done, okText = 'Kaydet') {
  const m = openModal(`<div><h1>${esc(title)}</h1>${fields.map((f, i) => `<label for="f${i}">${esc(f.label)}</label>${f.area
      ? `<textarea id="f${i}" rows="${f.area}" placeholder="${esc(f.ph || '')}">${esc(f.value || '')}</textarea>`
      : `<input id="f${i}" value="${esc(f.value || '')}" placeholder="${esc(f.ph || '')}" autocomplete="off">`}`).join('')}
    <div class="row" style="margin-top:14px"><button type="button" class="primary" data-ok>${esc(okText)}</button><button type="button" data-x>Vazgeç</button></div></div>`);
  m.querySelector('[data-x]').onclick = closeModal;
  onSubmit(m.firstChild, m.querySelector('[data-ok]'), () => { const v = fields.map((_, i) => m.querySelector('#f' + i).value.trim()); if (done(v) !== false) closeModal(); });
  m.querySelector('#f0')?.focus();
}
// Tarayıcının confirm() penceresi bazı önizleme ekranlarında engellendiği için kendi onay kutumuz
function confirmBox(message, yes, okText = 'Evet, sil') {
  const m = openModal(`<p><b>${esc(message)}</b></p><div class="row"><button class="primary" data-yes>${esc(okText)}</button><button data-no>Vazgeç</button></div>`);
  m.querySelector('[data-yes]').onclick = () => { closeModal(); yes(); };
  m.querySelector('[data-no]').onclick = closeModal;
}
// Açılır-kapanır bölümlerin durumu (ekran yenilense de korunur)
const openState = new Map();
const sec = (key, def, title, body, cls = '') => `<details class="${cls}" data-key="${esc(key)}" ${openState.get(key) ?? def ? 'open' : ''}><summary>${title}</summary><div class="sec">${body}</div></details>`;
document.addEventListener('toggle', e => { const k = e.target.dataset?.key; if (k) openState.set(k, e.target.open); }, true);
const rerender = fn => { const y = scrollY; fn(); scrollTo(0, y); };

/* ---------- tekrar takibi ---------- */
const logToday = () => db.log[day()] || (db.log[day()] = {answers: 0, wrong: 0, reps: 0});
const everyOf = o => o.rep.every || db.settings.every;
const daysLeft = date => Math.round((new Date(date + 'T12:00') - new Date(day() + 'T12:00')) / 864e5);
const isDue = o => !!o.rep.next && o.rep.next <= day();
function dueText(r) {
  if (!r.next) return 'Plan yok';
  const n = daysLeft(r.next);
  return n < 0 ? `⏰ ${-n} gün gecikti` : n === 0 ? '⏰ Bugün' : n === 1 ? 'Yarın' : `${n} gün sonra`;
}
const trDate = d => d ? d.split('-').reverse().join('.') : '—';
const repTarget = key => { const [kind, id] = key.split(':'); return (kind === 'n' ? db.notes : db.decks).find(x => x.id === id); };
const repBox = (kind, o) => `<div class="repbox"><button class="small" data-plus="${kind}:${o.id}" title="Tekrar ettim">🔁 ${o.rep.count} <b>+1</b></button>
  <button class="small due ${isDue(o) ? 'late' : ''}" data-plan="${kind}:${o.id}" title="Tekrar planını değiştir">${dueText(o.rep)} ⚙️</button></div>`;
const nextFrom = (from, count, every) => { const l = intervals(every); return l.length ? addDays(from, l[Math.min(count, l.length - 1)]) : ''; };
function markRepeated(target, redraw) {
  const items = [].concat(target), before = items.map(o => ({...o.rep}));
  for (const o of items) { o.rep.count++; o.rep.last = day(); o.rep.next = nextFrom(day(), o.rep.count, everyOf(o)); o.rep.updated = Date.now(); }
  logToday().reps += items.length;
  save(); redraw(); badges();
  const o = items[0];
  toast(items.length > 1 ? `${items.length} tekrar sayıldı.` : `Tekrar sayıldı (${o.rep.count}). Sıradaki: ${o.rep.next ? trDate(o.rep.next) : 'plan yok'}`, 'Geri al', () => {
    items.forEach((x, k) => x.rep = {...before[k], updated: Date.now()});
    logToday().reps = Math.max(0, logToday().reps - items.length); save(); redraw(); badges();
  });
}
const PRESETS = [['', 'Genel ayarı kullan'], ['1', 'Her gün'], ['2', '2 günde bir'], ['3', '3 günde bir'], ['7', 'Haftada bir'], ['30', 'Ayda bir'], ['1, 3, 7, 14, 30', 'Aralıklı: 1, 3, 7, 14, 30 gün'], ['0', 'Hatırlatma kapalı'], ['custom', 'Kendim yazacağım']];
function planForm(o, redraw) {
  const r = o.rep, preset = PRESETS.some(p => p[0] === r.every) ? r.every : 'custom';
  const m = openModal(`<div><h1>Tekrar planı</h1>
    <label for="pc">Kaç kez tekrar edildi?</label><input id="pc" type="number" min="0" inputmode="numeric" value="${r.count}">
    <label for="pl">Son tekrar tarihi</label><input id="pl" type="date" value="${r.last}">
    <label for="pe">Tekrar sıklığı</label><select id="pe">${PRESETS.map(([v, t]) => `<option value="${v}" ${v === preset ? 'selected' : ''}>${t}</option>`).join('')}</select>
    <input id="px" value="${esc(r.every)}" placeholder="gün aralıkları, örn. 2, 5, 10" ${preset === 'custom' ? '' : 'hidden'}>
    <label for="pn">Sıradaki tekrar tarihi (elle de seçebilirsiniz)</label><input id="pn" type="date" value="${r.next}">
    <div class="row" style="margin-top:14px"><button type="button" class="primary" data-ok>Kaydet</button><button type="button" data-x>Vazgeç</button></div></div>`);
  const q = id => m.querySelector('#' + id);
  const every = () => q('pe').value === 'custom' ? q('px').value.trim() : q('pe').value;
  const recalc = () => { const l = q('pl').value; q('pn').value = nextFrom(l || day(), Math.max(0, +q('pc').value || 0), every() || db.settings.every); };
  q('pe').onchange = () => { q('px').hidden = q('pe').value !== 'custom'; recalc(); };
  for (const id of ['pc', 'pl', 'px']) q(id).oninput = recalc;
  m.querySelector('[data-x]').onclick = closeModal;
  onSubmit(m.firstChild, m.querySelector('[data-ok]'), () => {
    o.rep = {count: Math.max(0, Math.round(+q('pc').value || 0)), last: q('pl').value, next: every() === '0' ? '' : q('pn').value, every: every(), updated: Date.now()};
    save(); closeModal(); redraw(); badges(); toast('Tekrar planı kaydedildi.');
  });
}
function bindRep(redraw) {
  on({'[data-plus]': el => markRepeated(repTarget(el.dataset.plus), () => rerender(redraw)),
      '[data-plan]': el => planForm(repTarget(el.dataset.plan), () => rerender(redraw))});
}
function badges() {
  const count = {notlar: db.notes.filter(isDue).length, kelimeler: db.decks.filter(isDue).length};
  for (const [tab, n] of Object.entries(count)) {
    const a = document.querySelector(`nav a[data-tab="${tab}"]`);
    let b = a.querySelector('i'); if (!b) a.append(b = document.createElement('i'));
    b.textContent = n; b.hidden = !n;
  }
}

/* ---------- zor kelimeler ---------- */
const isMarked = en => !!db.marks[norm(en)]?.on;
const starRegistry = new Map();
function starBtn(it, label = false) {
  const k = norm(it.en); if (!k) return '';
  starRegistry.set(k, it);
  return `<button class="small star ${isMarked(it.en) ? 'marked' : ''}" data-star="${esc(k)}" data-label="${label ? 1 : ''}" aria-label="Zor olarak işaretle">${starText(isMarked(it.en), label)}</button>`;
}
const starText = (marked, label) => (marked ? '★' : '☆') + (label ? (marked ? ' Zor listemde' : ' Zorlandım / karıştırdım') : '');
function setMark(it, value) {
  db.marks[norm(it.en)] = {on: value, updated: Date.now(), en: it.en, tr: it.tr || '', syn: synText(it), ctx: it.ctx || '', ctxTr: it.ctxTr || ''};
  save();
}
const synText = it => (it.synPairs || []).map(p => p.tr ? `${p.en}: ${p.tr}` : p.en).join(', ');
document.addEventListener('click', e => {
  const b = e.target.closest('[data-star]'); if (!b) return;
  const k = b.dataset.star, it = starRegistry.get(k); if (!it) return;
  setMark(it, !db.marks[k]?.on);
  document.querySelectorAll('[data-star]').forEach(x => { if (x.dataset.star === k) { x.classList.toggle('marked', db.marks[k].on); x.textContent = starText(db.marks[k].on, x.dataset.label); } });
});

const canSpeak = 'speechSynthesis' in window;
function speak(text) { if (!canSpeak) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text.replace(/_/g, ' ')); u.lang = 'en-US'; u.rate = .9; speechSynthesis.speak(u); }
const speakBtn = text => canSpeak ? `<button class="small" data-say="${esc(text)}" aria-label="Sesli oku">🔊</button>` : '';
document.addEventListener('click', e => { const b = e.target.closest('[data-say]'); if (b) speak(b.dataset.say); });
function on(map) { for (const [sel, fn] of Object.entries(map)) app.querySelectorAll(sel).forEach(el => el.onclick = e => fn(el, e)); }
const sentenceText = b => b.tokens.map(t => t.w.replace(/_/g, ' ')).join(' ');

function sentenceHTML(b, {reveal = false, plain = false} = {}) {
  return b.tokens.map((t, i) => {
    const prev = b.tokens[i - 1];
    const cls = plain ? '' : ['s', 'v', 'b', 'm'].filter(k => t[k]).join(' ');
    const sp = i ? `<span class="sp${!plain && prev.s && t.s ? ' s' : ''}"> </span>` : '';
    return `${sp}<button class="tok" data-i="${i}"><span class="en ${cls}">${show(t.w)}</span><span class="mean"${reveal && t.tr ? '' : ' hidden'}>${esc(t.tr)}</span></button>`;
  }).join('');
}
const chip = (en, tr, cls = '') => `<button class="chip ${cls}"><span>${esc(en)}</span><span class="mean" hidden>${esc(tr || 'anlam eklenmemiş')}</span></button>`;
const glossHTML = w => `<div class="gloss">${chip(w.en, w.tr, 'main')}${w.syn.filter(p => p.en).map(p => `<span class="sep">=</span>${chip(p.en, p.tr)}`).join('')}${w.rel.filter(p => p.en).map((p, i) => `<span class="sep">${i ? ',' : '—'}</span>${chip(p.en, p.tr)}`).join('')}</div>`;

/* ---------- not listesi ---------- */
let noteQuery = '', noteSort = 'stage';
const noteCard = n => `<div class="card row between"><a class="item grow" href="#/not/${n.id}"><b>${esc(n.title || 'Başlıksız not')}</b><div class="soft">${esc(trDate(n.date))} · ${n.blocks.length} cümle${noteSort === 'stage' ? '' : ' · ' + esc(n.stage)}</div></a>${repBox('n', n)}</div>`;
function dueBanner() {
  const notes = db.notes.filter(isDue), decks = db.decks.filter(isDue);
  if (!notes.length && !decks.length) return '';
  return sec('due-banner', false, `⏰ Tekrar zamanı gelen: ${notes.length} not, ${decks.length} deste`,
    [...notes.map(n => `<p><a href="#/not/${n.id}">📓 ${esc(n.title || 'Başlıksız not')}</a> <span class="soft">${dueText(n.rep)}</span></p>`),
     ...decks.map(d => `<p><a href="#/deste/${d.id}">🗂️ ${esc(d.name)}</a> <span class="soft">${dueText(d.rep)}</span></p>`)].join(''), 'card banner');
}
function viewNotes() {
  app.innerHTML = `<div class="row between"><h1>Notlarım</h1><button class="primary" id="new">+ Yeni not</button></div>
    ${backupBanner()}${dueBanner()}
    <input id="q" type="search" placeholder="Notlarda ara…" value="${esc(noteQuery)}">
    <select id="sort" style="margin:8px 0" aria-label="Sıralama"><option value="stage">Etaplara göre</option><option value="due">Tekrar zamanı en yakın</option><option value="few">En az tekrar edilen</option><option value="many">En çok tekrar edilen</option></select>
    <div id="list"></div>
    ${db.notes.length ? '<a class="btn" href="#/aktar/all">📄 Notları PDF / Word olarak kaydet</a>' : ''}`;
  const draw = () => {
    const q = noteQuery.toLocaleLowerCase('tr');
    const found = db.notes.filter(n => !q || [n.title, n.stage, ...n.blocks.flatMap(b => [sentenceText(b), b.tr, ...b.words.map(w => w.en + ' ' + w.tr)])].join(' ').toLocaleLowerCase('tr').includes(q));
    let html;
    if (noteSort === 'stage') {
      const stages = [...new Set(found.map(n => n.stage || 'Etapsız'))].sort(byName);
      html = stages.map(s => {
        const inStage = found.filter(n => (n.stage || 'Etapsız') === s).sort((a, b) => byName(a.date + a.title, b.date + b.title));
        return sec('stage:' + s, true, `${esc(s)} <span class="soft">(${inStage.length})</span>`, inStage.map(noteCard).join(''), 'stage');
      }).join('');
    } else {
      const order = {due: (a, b) => (a.rep.next || '9999').localeCompare(b.rep.next || '9999'), few: (a, b) => a.rep.count - b.rep.count, many: (a, b) => b.rep.count - a.rep.count}[noteSort];
      html = [...found].sort(order).map(noteCard).join('');
    }
    app.querySelector('#list').innerHTML = html || `<p class="soft">${q ? 'Eşleşen not yok.' : 'Henüz not yok. “+ Yeni not” ile başlayın.'}</p>`;
    bindRep(viewNotes);
  };
  bindBackupBanner();
  app.querySelector('#sort').value = noteSort;
  draw();
  app.querySelector('#sort').onchange = e => { noteSort = e.target.value; draw(); };
  app.querySelector('#q').oninput = e => { noteQuery = e.target.value; draw(); };
  app.querySelector('#new').onclick = () => {
    const last = db.notes[db.notes.length - 1];
    const n = {id: uid(), title: '', stage: last?.stage || '1. Etap', date: day(), updated: Date.now(), blocks: [], rep: cleanRep(null, day(), db.settings.every)};
    db.notes.push(n); save(); location.hash = '#/duzenle/' + n.id;
  };
}

/* ---------- not okuma ---------- */
const preview = b => esc(sentenceText(b).slice(0, 40)) + (sentenceText(b).length > 40 ? '…' : '');
const trHTML = b => (b.trTokens || []).map((t, i) => {
  const sp = i ? `<span class="${t.s && b.trTokens[i - 1].s ? 'en s' : ''}"> </span>` : '';
  return `${sp}<span class="en ${['s', 'v', 'b', 'm'].filter(k => t[k]).join(' ')}">${esc(t.w.replace(/_/g, ' '))}</span>`;
}).join('');
function viewNote(n) {
  const wordItem = (b, w) => ({en: w.en, tr: w.tr, synPairs: w.syn.filter(p => p.en), ctx: sentenceText(b), ctxTr: b.tr});
  app.innerHTML = `<a class="soft" href="#/notlar">‹ Notlar</a><div class="row between"><h1 class="grow">${esc(n.title || 'Başlıksız not')}</h1>${repBox('n', n)}</div>
    ${sec('actions', false, '☰ İşlemler', `<div class="row"><a class="btn primary" href="#/egzersiz/${n.id}">🎯 Egzersiz yap</a><a class="btn" href="#/duzenle/${n.id}">✏️ Düzenle</a><a class="btn" href="#/aktar/${n.id}">📄 PDF / Word</a><button id="all">👁 Anlamları göster</button><button id="fold">↕ Hepsini aç/kapat</button></div>
    `, 'actions')}
    <p class="soft">${esc(n.stage)} · Son tekrar: ${trDate(n.rep.last)} · Önce hatırlamaya çalışın, sonra kelimeye dokunun.</p>
    ${n.blocks.map((b, i) => {
      const words = b.words.filter(w => w.en);
      return sec('v:' + b.id, true, `${i + 1}. cümle <span class="soft closed-only">${preview(b)}</span>`, `<div data-b="${i}">
        <div class="sentence">${sentenceHTML(b)}</div>
        <div class="row" style="margin:6px 0">${speakBtn(sentenceText(b))}</div>
        ${b.tr ? sec('vt:' + b.id, false, 'Cümlenin Türkçesi', `<p data-trtext>${trHTML(b)}</p>`, 'sub') : ''}
        ${words.length ? sec('vw:' + b.id, false, `Kelimeler ve eş anlamlılar (${words.length})`, words.map(w => `<div class="row between"><div class="grow">${glossHTML(w)}</div>${starBtn(wordItem(b, w))}</div>`).join(''), 'sub') : ''}
        ${b.memo ? sec('vm:' + b.id, false, '📝 Ek açıklama', `<p style="white-space:pre-wrap">${esc(b.memo)}</p>`, 'sub') : ''}
      </div>`, 'card');
    }).join('') || '<p class="soft">Bu notta henüz cümle yok. “Düzenle” ile ekleyin.</p>'}
    ${n.blocks.some(b => b.words.some(w => w.en && w.tr)) ? '<button id="todeck">🗂️ Bu notun kelimelerini desteye aktar</button>' : ''}`;
  bindRep(() => viewNote(n));
  on({
    '.tok': el => {
      const b = n.blocks[el.closest('[data-b]').dataset.b], t = b.tokens[el.dataset.i], m = el.querySelector('.mean');
      if (t.tr) { m.hidden = !m.hidden; return; }
      ask(`“${t.w.replace(/_/g, ' ')}” için Türkçe anlam`, [{label: 'Anlam'}], ([v]) => { t.tr = v; m.textContent = v; m.hidden = !v; touch(n); });
    },
    '.chip': el => { const m = el.querySelector('.mean'); m.hidden = !m.hidden; },
    '#all': el => {
      const open = !el.dataset.open; el.dataset.open = open ? '1' : ''; el.textContent = open ? '🙈 Anlamları gizle' : '👁 Anlamları göster';
      app.querySelectorAll('.mean').forEach(m => m.hidden = !open || !m.textContent);
      if (open) app.querySelectorAll('details:not(.actions)').forEach(d => d.open = true);
    },
    '#fold': () => { const all = [...app.querySelectorAll('details:not(.actions)')]; const open = all.some(d => !d.open); all.forEach(d => d.open = open); },
    '#todeck': () => {
      const name = `${n.title || n.date} (nottan)`;
      let deck = db.decks.find(d => d.name === name);
      if (!deck) db.decks.push(deck = {id: uid(), name, words: [], updated: Date.now(), rep: cleanRep(null, day(), db.settings.every)});
      let added = 0;
      for (const b of n.blocks) for (const w of b.words) {
        if (!w.en || !w.tr || deck.words.some(x => norm(x.en) === norm(w.en))) continue;
        deck.words.push(newWord({en: w.en, tr: w.tr, syn: synText({synPairs: w.syn.filter(p => p.en)}), ctx: sentenceText(b), ctxTr: b.tr}));
        added++;
      }
      touch(deck); badges(); toast(added ? `${added} kelime “${name}” destesine eklendi.` : 'Eklenecek yeni kelime yok.');
    }
  });
}
const newWord = f => ({id: uid(), syn: '', ctx: '', ctxTr: '', ...f, box: 0, due: day(), wrong: 0, right: 0, seen: 0, studied: 0});

/* ---------- PDF / Word olarak kaydetme ---------- */
let exportMeanings = true;
const noteOrder = (a, b) => byName(a.stage + a.date + a.title, b.stage + b.date + b.title);
function exportNotes(scope) {
  if (scope === 'all') return [...db.notes].sort(noteOrder);
  if (scope.startsWith('stage:')) return db.notes.filter(n => n.stage === scope.slice(6)).sort(noteOrder);
  return db.notes.filter(n => n.id === scope);
}
// Not içeriğini hem ekran/PDF hem Word için ortak "paragraf" listesine çevirir
function docModel(notes, meanings) {
  const out = [], para = (type, runs) => out.push({type, runs});
  const text = (t, f = {}) => ({t, ...f});
  const withTr = p => p.en + (meanings && p.tr ? ` (${p.tr})` : '');
  for (const n of notes) {
    para('h1', [text(n.title || 'Başlıksız not')]);
    para('soft', [text(`${n.stage} · ${trDate(n.date)}`)]);
    n.blocks.forEach((b, i) => {
      para('h2', [text(`${i + 1}. cümle`)]);
      para('sentence', b.tokens.flatMap((t, k) => [
        ...(k ? [text(' ', {s: t.s && b.tokens[k - 1].s})] : []),
        text(t.w.replace(/_/g, ' '), {s: t.s, v: t.v, b: t.b, m: t.m})
      ]));
      if (meanings && b.tr) para('p', [text('Türkçesi: ', {b: true}), ...b.trTokens.flatMap((t, k) => [
        ...(k ? [text(' ', {s: t.s && b.trTokens[k - 1].s})] : []), text(t.w.replace(/_/g, ' '), {s: t.s, v: t.v, b: t.b, m: t.m})])]);
      const glossary = b.tokens.filter(t => t.tr).map(t => `${norm(t.w)}: ${t.tr}`);
      if (meanings && glossary.length) para('soft', [text(glossary.join('  ·  '))]);
      for (const w of b.words.filter(w => w.en)) {
        const syn = w.syn.filter(p => p.en), rel = w.rel.filter(p => p.en);
        para('p', [text(w.en, {b: true}), text((meanings && w.tr ? ` (${w.tr})` : '') + syn.map(p => ' = ' + withTr(p)).join('') + (rel.length ? ' — ' + rel.map(withTr).join(', ') : ''))]);
      }
      if (b.memo) para('p', [text('Not: ' + b.memo)]);
    });
  }
  return out;
}
const docHTML = model => model.map(p => {
  const inner = p.runs.map(r => `<span class="en ${['s', 'v', 'b', 'm'].filter(k => r[k]).join(' ')}">${esc(r.t)}</span>`).join('');
  return `<div class="d-${p.type}">${inner}</div>`;
}).join('');

// Kütüphanesiz .docx: sıkıştırmasız ZIP içinde WordprocessingML
const CRC = Array.from({length: 256}, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = bytes => { let c = ~0; for (const b of bytes) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
function zip(files) {
  const enc = new TextEncoder(), parts = [], dir = [];
  const le = (...fields) => { const out = []; for (const [v, size] of fields) for (let i = 0; i < size; i++) out.push((v >>> (8 * i)) & 255); return new Uint8Array(out); };
  let offset = 0;
  for (const [name, content] of files) {
    const n = enc.encode(name), data = enc.encode(content), crc = crc32(data);
    const common = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x21, 2], [crc, 4], [data.length, 4], [data.length, 4], [n.length, 2], [0, 2]];
    const local = le([0x04034b50, 4], ...common);
    parts.push(local, n, data);
    dir.push(le([0x02014b50, 4], [20, 2], ...common, [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]), n);
    offset += local.length + n.length + data.length;
  }
  const size = dir.reduce((t, p) => t + p.length, 0);
  return [...parts, ...dir, le([0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [size, 4], [offset, 4], [0, 2])];
}
const xml = t => esc(String(t).replace(/[^\t\n\r -퟿-�\u{10000}-\u{10ffff}]/gu, ''));
function docxParts(model) {
  const SIZE = {h1: 36, h2: 22, sentence: 30, p: 22, soft: 19};
  const run = (r, type) => {
    const color = r.v ? 'D42121' : r.m ? '1565D8' : type === 'soft' || type === 'h2' ? '66707F' : '';
    const props = (r.b || type === 'h1' || type === 'h2' ? '<w:b/>' : '') + (color ? `<w:color w:val="${color}"/>` : '') +
      `<w:sz w:val="${SIZE[type]}"/>` + (r.s ? '<w:shd w:val="clear" w:color="auto" w:fill="FFF06A"/>' : '');
    return r.t.split('\n').map((line, i) => `<w:r><w:rPr>${props}</w:rPr>${i ? '<w:br/>' : ''}<w:t xml:space="preserve">${xml(line)}</w:t></w:r>`).join('');
  };
  const body = model.map(p => `<w:p><w:pPr>${p.type === 'h1' || p.type === 'h2' ? '<w:keepNext/>' : ''}<w:spacing w:before="${p.type === 'h1' ? 360 : p.type === 'h2' ? 200 : 0}" w:after="100"/></w:pPr>${p.runs.map(r => run(r, p.type)).join('')}</w:p>`).join('');
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  return [
    ['[Content_Types].xml', `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`],
    ['_rels/.rels', `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`],
    ['word/document.xml', `${head}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`]
  ];
}
function viewExport(scope) {
  if (!exportNotes(scope).length) scope = 'all';
  const notes = exportNotes(scope), model = docModel(notes, exportMeanings);
  const stages = [...new Set(db.notes.map(n => n.stage).filter(Boolean))].sort(byName);
  const choices = [['all', 'Tüm notlar'], ...stages.map(s => ['stage:' + s, 'Etap: ' + s]), ...[...db.notes].sort(noteOrder).map(n => [n.id, 'Not: ' + (n.title || 'Başlıksız not')])];
  app.innerHTML = `<div class="noprint"><a class="soft" href="#/notlar">‹ Notlar</a><h1>PDF / Word olarak kaydet</h1>
    <div class="card"><label for="scope">Hangi notlar?</label><select id="scope">${choices.map(([v, t]) => `<option value="${esc(v)}" ${v === scope ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
      <label class="pick"><input type="checkbox" id="meanings" ${exportMeanings ? 'checked' : ''}> Türkçeleri dahil et (kendinizi sınamak için kaldırın)</label>
      <div class="row"><button class="primary" id="word">⬇️ Word indir</button><button id="pdf">🖨️ PDF kaydet</button></div>
      <p class="soft">PDF için açılan yazdırma ekranında hedef olarak “PDF olarak kaydet” seçin. Aşağıda önizleme var.</p></div></div>
    <div class="paper">${docHTML(model) || '<p>Kaydedilecek not yok.</p>'}</div>`;
  const framed = window.self !== window.top;
  app.querySelector('#scope').onchange = e => viewExport(e.target.value);
  app.querySelector('#meanings').onchange = e => { exportMeanings = e.target.checked; rerender(() => viewExport(scope)); };
  on({
    '#word': () => {
      if (!notes.length) return toast('Kaydedilecek not yok.');
      const name = (notes.length === 1 ? notes[0].title : scope.startsWith('stage:') ? scope.slice(6) : 'Notlarim').replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'not';
      download(name + '.docx', new Blob(zip(docxParts(model))), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      if (framed) toast('Dosya inmediyse uygulamayı Chrome’da veya kurulu halinden açın.');
    },
    '#pdf': () => {
      if (framed) toast('Yazdırma ekranı açılmazsa uygulamayı Chrome’da veya kurulu halinden açın.');
      window.print();
    }
  });
}

/* ---------- not düzenleme ---------- */
let tool = 's';
function tokenize(text, old) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  // En uzun ortak dizi: cümle düzeltilince boyalar ve anlamlar kaybolmasın
  const L = Array.from({length: old.length + 1}, () => new Array(words.length + 1).fill(0));
  for (let i = old.length - 1; i >= 0; i--) for (let j = words.length - 1; j >= 0; j--)
    L[i][j] = norm(old[i].w) === norm(words[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = words.map(w => ({w, tr: '', s: false, v: false, b: false, m: false}));
  for (let i = 0, j = 0; i < old.length && j < words.length;) {
    if (norm(old[i].w) === norm(words[j])) { out[j] = {...old[i], w: words[j]}; i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
  }
  return out;
}
function knownMeaning(word) {
  const k = norm(word);
  for (const n of db.notes) for (const b of n.blocks) {
    const hit = b.tokens.find(t => t.tr && norm(t.w) === k) || b.words.find(w => w.tr && norm(w.en) === k);
    if (hit) return hit.tr;
  }
  for (const n of db.notes) for (const b of n.blocks) for (const w of b.words) { const hit = [...w.syn, ...w.rel].find(p => p.tr && norm(p.en) === k); if (hit) return hit.tr; }
  for (const d of db.decks) { const hit = d.words.find(w => norm(w.en) === k); if (hit) return hit.tr; }
  return '';
}
const TOOLS = [['s', '<span class="en s">Özne</span>'], ['v', '<span class="en v">Yüklem</span>'], ['b', '<b>Kalın</b>'], ['m', '<span class="en m">Mavi</span>'], ['tr', '💬 Anlam'], ['x', '🧽 Sil']];

const wordTitle = w => `${esc(w.en || 'Yeni kelime')}${w.tr ? ' — ' + esc(w.tr) : ''} <span class="soft">${w.syn.length ? '= ' + w.syn.length : ''}${w.rel.length ? ' · — ' + w.rel.length : ''}</span>`;
// "important: önemli = crucial: kritik, vital — importance: önem"
function parseQuick(text) {
  const pair = x => { const [en, ...tr] = x.split(':'); return {en: en.trim(), tr: tr.join(':').trim()}; };
  const many = x => x.split(/[=,;]/).map(pair).filter(p => p.en);
  return text.split('\n').map(line => {
    const [left, ...rel] = line.split(/\s*(?:—|–|--|\s-\s)\s*/);
    const [head, ...syn] = many(left);
    return head && {id: uid(), en: head.en, tr: head.tr, syn, rel: rel.flatMap(many)};
  }).filter(Boolean);
}
function viewEdit(n) {
  const stages = [...new Set(db.notes.map(x => x.stage).filter(Boolean))];
  const pairRow = (p, kind, wi, pi) => `<div class="pair"><b>${kind === 'syn' ? '=' : '—'}</b>
    <input data-p="${kind},${wi},${pi},en" value="${esc(p.en)}" placeholder="${kind === 'syn' ? 'eş anlamlı' : 'ilişkili'}" autocapitalize="off">
    <input data-p="${kind},${wi},${pi},tr" value="${esc(p.tr)}" placeholder="Türkçesi">
    <button type="button" data-delpair="${kind},${wi},${pi}" aria-label="Sil">✕</button></div>`;
  const wordBox = (w, wi) => `<div class="word-edit">${sec('ew:' + w.id, false, `<span data-wtitle="${wi}">${wordTitle(w)}</span>`, `
    <div class="pair"><b>•</b><input data-w="${wi},en" value="${esc(w.en)}" placeholder="İngilizce" autocapitalize="off"><input data-w="${wi},tr" value="${esc(w.tr)}" placeholder="Türkçesi"><span></span></div>
    ${w.syn.map((p, pi) => pairRow(p, 'syn', wi, pi)).join('')}${w.rel.map((p, pi) => pairRow(p, 'rel', wi, pi)).join('')}
    <div class="row" style="margin-top:8px"><button class="small" data-addpair="syn,${wi}">+ Eş anlamlı (=)</button><button class="small" data-addpair="rel,${wi}">+ İlişkili (—)</button></div>`)}
    <button class="delx" data-delword="${wi}" aria-label="Kelimeyi sil" title="Kelimeyi sil">✕</button></div>`;
  app.innerHTML = `<div class="row between"><h1>Notu düzenle</h1><a class="btn primary" href="#/not/${n.id}">✓ Bitti</a></div>
    ${sec('info:' + n.id, !n.blocks.length, `Not bilgileri <span class="soft">${esc(n.title)} · ${esc(n.stage)}</span>`, `
      <label for="title">Başlık</label><input id="title" value="${esc(n.title)}" placeholder="örn. 1. Gün – Present Simple">
      <label for="stage">Etap / sınıf</label><input id="stage" list="stages" value="${esc(n.stage)}"><datalist id="stages">${stages.map(s => `<option value="${esc(s)}">`).join('')}</datalist>
      <label for="date">Tarih</label><input id="date" type="date" value="${esc(n.date)}">`, 'card')}
    <div class="soft">Notlar otomatik kaydedilir. Başlıklara basarak bölümleri açıp kapatın.</div>
    <div class="tools">${TOOLS.map(([k, h]) => `<button data-tool="${k}" class="${tool === k ? 'on' : ''}">${h}</button>`).join('')}</div>
    ${n.blocks.map((b, bi) => sec('e:' + b.id, n.blocks.length === 1, `${bi + 1}. cümle <span class="soft closed-only">${preview(b)}</span>`, `<div data-b="${bi}">
      <label>İngilizce cümle (kalıpları alt çizgiyle bağlayın: look_forward_to)</label>
      <textarea data-f="text" autocapitalize="sentences">${esc(b.tokens.map(t => t.w).join(' '))}</textarea>
      <div class="soft">Aracı seçip aşağıdaki kelimelere dokunun:</div>
      <div class="paint sentence">${paintHTML(b)}</div>
      ${sec('et:' + b.id, false, `Cümlenin Türkçesi ${b.tr ? '✓' : ''}`, `<textarea data-f="tr" aria-label="Cümlenin Türkçesi">${esc(b.tr)}</textarea>
        <div class="tools inner">${TOOLS.filter(([k]) => k !== 'tr').map(([k, h]) => `<button data-tool="${k}" class="${tool === k ? 'on' : ''}">${h}</button>`).join('')}</div>
        <div class="soft">Aracı seçip Türkçe kelimelere dokunun:</div>
        <div class="paint sentence trpaint">${paintHTML({tokens: b.trTokens || []})}</div>`, 'sub')}
      ${sec('ews:' + b.id, false, `Kelimeler, eş anlamlılar (=), ilişkililer (—) <span class="soft">(${b.words.length})</span>`, `${b.words.map(wordBox).join('')}<button class="small" data-addword>+ Kelime ekle</button> <button class="small" data-quick>⚡ Hızlı ekle</button>`, 'sub')}
      ${sec('em:' + b.id, false, `Ek açıklama ${b.memo ? '✓' : ''}`, `<textarea data-f="memo" aria-label="Ek açıklama">${esc(b.memo)}</textarea>`, 'sub')}
      <button class="small danger" data-delblock>🗑 Cümleyi sil</button></div>`, 'card')).join('')}
    <div class="row"><button class="primary" id="addblock">+ Cümle ekle</button><button class="danger" id="delnote">🗑 Notu sil</button></div>`;

  const redraw = () => { const y = scrollY; touch(n); viewEdit(n); scrollTo(0, y); };
  const blockOf = el => n.blocks[el.closest('[data-b]').dataset.b];
  for (const f of ['title', 'stage', 'date']) app.querySelector('#' + f).oninput = e => { n[f] = e.target.value; touch(n); };
  app.querySelectorAll('[data-f]').forEach(el => el.oninput = () => {
    const b = blockOf(el);
    if (el.dataset.f === 'text') { b.tokens = tokenize(el.value, b.tokens); el.closest('[data-b]').querySelector('.paint').innerHTML = paintHTML(b); }
    else b[el.dataset.f] = el.value;
    if (el.dataset.f === 'tr') { b.trTokens = tokenize(el.value, b.trTokens || []); el.closest('[data-b]').querySelector('.trpaint').innerHTML = paintHTML({tokens: b.trTokens}); }
    touch(n);
  });
  app.querySelectorAll('[data-w]').forEach(el => el.oninput = () => { const [wi, k] = el.dataset.w.split(','); const w = blockOf(el).words[wi]; w[k] = el.value; el.closest('[data-b]').querySelector(`[data-wtitle="${wi}"]`).innerHTML = wordTitle(w); touch(n); });
  app.querySelectorAll('[data-p]').forEach(el => el.oninput = () => { const [kind, wi, pi, k] = el.dataset.p.split(','); blockOf(el).words[wi][kind][pi][k] = el.value; touch(n); });
  app.querySelectorAll('.paint').forEach(box => box.onclick = e => {
    const el = e.target.closest('[data-i]'); if (!el) return;
    const b = blockOf(box), turkish = box.classList.contains('trpaint'), tokens = turkish ? b.trTokens : b.tokens, t = tokens[el.dataset.i];
    const done = () => { box.innerHTML = paintHTML({tokens}); touch(n); };
    if (turkish && tool === 'tr') return toast('Türkçe cümlede boyama aracı seçin (Özne, Yüklem, Kalın, Mavi).');
    if (tool === 'tr') return ask(`“${t.w.replace(/_/g, ' ')}” için Türkçe anlam`, [{label: 'Anlam', value: t.tr || knownMeaning(t.w)}], ([v]) => { t.tr = v; done(); });
    if (tool === 'x') t.s = t.v = t.b = t.m = false;
    else { t[tool] = !t[tool]; if (t[tool] && tool === 'v') t.m = false; if (t[tool] && tool === 'm') t.v = false; }
    done();
  });
  on({
    '[data-tool]': el => { tool = el.dataset.tool; app.querySelectorAll('[data-tool]').forEach(x => x.classList.toggle('on', x.dataset.tool === tool)); },
    '#addblock': () => {
      for (const b of n.blocks) openState.set('e:' + b.id, false);
      const b = {id: uid(), tokens: [], tr: '', trTokens: [], memo: '', words: []}; n.blocks.push(b); openState.set('e:' + b.id, true); openState.set('info:' + n.id, false);
      touch(n); viewEdit(n); const a = app.querySelectorAll('[data-f=text]'); a[a.length - 1].focus();
    },
    '#delnote': () => confirmBox('Bu not kalıcı olarak silinsin mi?', () => { db.notes = db.notes.filter(x => x !== n); save(); badges(); location.hash = '#/notlar'; }),
    '[data-delblock]': el => { const b = blockOf(el); confirmBox('Bu cümle silinsin mi?', () => { n.blocks.splice(n.blocks.indexOf(b), 1); redraw(); }); },
    '[data-addword]': el => { const b = blockOf(el), w = {id: uid(), en: '', tr: '', syn: [], rel: []}; b.words.push(w); openState.set('ew:' + w.id, true); openState.set('e:' + b.id, true); openState.set('ews:' + b.id, true); redraw(); },
    '[data-quick]': el => { const b = blockOf(el); ask('Hızlı kelime ekle', [{label: 'Her satır bir kelime. “=” eş anlamlı, “—” (veya boşluklu - ) ilişkili. Türkçe için “:” koyun, virgül yerine / kullanın.', area: 7,
      ph: 'important: önemli = crucial: kritik, vital — importance: önem'}], ([text]) => {
      const words = parseQuick(text);
      if (!words.length) { toast('Eklenecek kelime bulunamadı.'); return false; }
      b.words.push(...words); openState.set('e:' + b.id, true); openState.set('ews:' + b.id, true); redraw(); toast(`${words.length} kelime eklendi.`);
    }, 'Ekle'); },
    '[data-delword]': el => { const b = blockOf(el), w = b.words[el.dataset.delword]; confirmBox(`“${w.en || 'Yeni kelime'}” silinsin mi?`, () => { b.words.splice(b.words.indexOf(w), 1); redraw(); }); },
    '[data-addpair]': el => { const [kind, wi] = el.dataset.addpair.split(','); blockOf(el).words[wi][kind].push({en: '', tr: ''}); redraw(); },
    '[data-delpair]': el => { const [kind, wi, pi] = el.dataset.delpair.split(','); blockOf(el).words[wi][kind].splice(pi, 1); redraw(); }
  });
}
const paintHTML = b => b.tokens.map((t, i) => `<button data-i="${i}"><span class="en ${['s', 'v', 'b', 'm'].filter(k => t[k]).join(' ')} ${t.tr ? 'has' : ''}">${show(t.w)}</span></button>`).join('');

/* ---------- soru üretimi ---------- */
// "large: geniş, huge" -> [{en:'large', tr:'geniş'}, {en:'huge', tr:''}]
const parseSyn = s => s.split(/[,;=]/).map(x => { const [en, ...tr] = x.split(':'); return {en: en.trim(), tr: tr.join(':').trim()}; }).filter(p => p.en);
const splitSyn = s => parseSyn(s).map(p => p.en);
function uniq(items, key) { const seen = new Set(); return items.filter(x => { const k = key(x); if (!k || seen.has(k)) return false; seen.add(k); return true; }); }
function noteItems(n) {
  const out = [];
  for (const b of n.blocks) {
    const ctx = sentenceText(b), ctxTr = b.tr;
    for (const w of b.words) if (w.en) {
      const synPairs = w.syn.filter(p => p.en);
      out.push({en: w.en, tr: w.tr, syn: synPairs.map(p => p.en), synPairs, ctx, ctxTr});
      for (const p of [...w.syn, ...w.rel]) if (p.en && p.tr) out.push({en: p.en, tr: p.tr, syn: [], synPairs: [], ctx: '', ctxTr: ''});
    }
    for (const t of b.tokens) if (t.tr) out.push({en: norm(t.w), tr: t.tr, syn: [], synPairs: [], ctx, ctxTr});
  }
  return uniq(out.filter(x => x.tr || x.syn.length), x => norm(x.en));
}
const deckItem = w => { const synPairs = parseSyn(w.syn); return {en: w.en, tr: w.tr, syn: synPairs.map(p => p.en), synPairs, ctx: w.ctx, ctxTr: w.ctxTr, ref: w}; };
function pool() {
  return [...db.decks.flatMap(d => d.words.map(deckItem)), ...db.notes.flatMap(noteItems)];
}
// Seçeneklerin karşılıklarını bulmak için sözlük
function lexicon() {
  const en = new Map(), tr = new Map();
  const put = (e, t) => { if (!e || !t) return; if (!en.has(norm(e))) en.set(norm(e), t); if (!tr.has(norm(t))) tr.set(norm(t), e); };
  for (const x of pool()) { put(x.en, x.tr); for (const p of x.synPairs) put(p.en, p.tr); }
  for (const n of db.notes) for (const b of n.blocks) for (const w of b.words) for (const p of [...w.syn, ...w.rel]) put(p.en, p.tr);
  return {en, tr};
}
function counterpart(q, option, lex) {
  if (q.optLang === 'tr') return norm(option) === norm(q.it.tr) ? q.it.en : lex.tr.get(norm(option));
  if (norm(option) === norm(q.it.en)) return q.it.tr;
  return q.it.synPairs.find(p => p.tr && norm(p.en) === norm(option))?.tr || lex.en.get(norm(option)) || knownMeaning(option);
}
function options(answer, near, far, banned = []) {
  const no = new Set([answer, ...banned].map(norm));
  const pick = arr => shuffle(uniq(arr.filter(x => x && !no.has(norm(x))), norm));
  const wrong = uniq([...pick(near), ...pick(far)], norm).slice(0, 3);
  return wrong.length ? shuffle([answer, ...wrong]) : null;
}
function blank(sentence, word) {
  const safe = word.replace(/_/g, ' ').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?<![\\p{L}])${safe}(?:s|es|d|ed|ing)?(?![\\p{L}])`, 'iu');
  return re.test(sentence) ? sentence.replace(re, '_____') : null;
}
// Her mod: items -> soru listesi
const MODES = {
  card: {name: '🃏 Kart: EN → TR', make: items => items.filter(x => x.tr).map(x => ({type: 'card', front: x.en, back: x.tr, say: x.en, it: x}))},
  cardTr: {name: '🃏 Kart: TR → EN', make: items => items.filter(x => x.tr).map(x => ({type: 'card', front: x.tr, back: x.en, it: x}))},
  mcTr: {name: '✅ Test: Türkçesi', make: (items, all) => items.filter(x => x.tr).map(x => {
    const banned = all.filter(y => norm(y.en) === norm(x.en)).map(y => y.tr);
    return {type: 'mc', optLang: 'tr', prompt: x.en, say: x.en, answer: x.tr, opts: options(x.tr, items.map(y => y.tr), all.map(y => y.tr), banned), it: x};
  })},
  mcEn: {name: '✅ Test: İngilizcesi', make: (items, all) => items.filter(x => x.tr).map(x => {
    const banned = all.filter(y => norm(y.tr) === norm(x.tr)).map(y => y.en);
    return {type: 'mc', optLang: 'en', prompt: x.tr, answer: x.en, opts: options(x.en, items.map(y => y.en), all.map(y => y.en), [...banned, ...x.syn]), it: x};
  })},
  syn: {name: '🔁 Test: Eş anlamlı', make: (items, all) => items.filter(x => x.syn.length).map(x => {
    const mine = all.filter(y => norm(y.en) === norm(x.en)).flatMap(y => y.syn);
    const answer = shuffle(x.syn)[0];
    return {type: 'mc', optLang: 'en', prompt: x.en, hint: 'Eş anlamlısı hangisi?', say: x.en, answer, opts: options(answer, items.flatMap(y => [y.en, ...y.syn]), all.flatMap(y => [y.en, ...y.syn]), [x.en, ...x.syn, ...mine]), it: x};
  })},
  gap: {name: '🧩 Bağlamda boşluk', make: (items, all) => items.filter(x => x.ctx && blank(x.ctx, x.en)).map(x => (
    {type: 'mc', optLang: 'en', prompt: blank(x.ctx, x.en), hint: x.ctxTr, hideHint: true, answer: x.en, opts: options(x.en, items.map(y => y.en), all.map(y => y.en), x.syn), it: x}))},
  write: {name: '⌨️ Yazarak: İngilizcesi', make: items => items.filter(x => x.tr).map(x => ({type: 'write', prompt: x.tr, answer: x.en, it: x}))}
};
const SENTENCE_MODES = {
  sTr: {name: '💭 Cümleyi anla', make: bs => bs.filter(b => b.tr).map(b => ({type: 'card', front: sentenceText(b), back: b.tr, say: sentenceText(b)}))},
  sv: {name: '🖍️ Özneyi bul', make: bs => bs.filter(b => b.tokens.some(t => t.s)).map(b => ({type: 'find', key: 's', label: 'Özneye ait tüm kelimelere dokunun', b}))},
  vb: {name: '🔴 Yüklemi bul', make: bs => bs.filter(b => b.tokens.some(t => t.v)).map(b => ({type: 'find', key: 'v', label: 'Yükleme ait tüm kelimelere dokunun', b}))},
  order: {name: '🔀 Cümleyi kur', make: bs => bs.filter(b => b.tokens.length > 2).map(b => ({type: 'order', b}))}
};

/* ---------- egzersiz akışı ---------- */
// Cevaptan sonra gösterilen açıklama: iki dil, eş anlamlılar, bağlam cümlesi
function detail(it) {
  return `<div class="detail"><div class="row between"><div class="grow"><b>${show(it.en)}</b> ${speakBtn(it.en)}<div>🇹🇷 ${esc(it.tr || 'Türkçesi eklenmemiş')}</div></div>${starBtn(it)}</div>
    ${it.synPairs.length ? `<div class="syns">${it.synPairs.map(p => `<span>= <b>${esc(p.en)}</b> (${esc(p.tr || knownMeaning(p.en) || 'anlam eklenmemiş')})</span>`).join('')}</div>` : ''}
    ${it.ctx ? `<div class="ctx"><p>🇬🇧 ${esc(it.ctx.replace(/_/g, ' '))} ${speakBtn(it.ctx)}</p><p class="soft">🇹🇷 ${esc(it.ctxTr || 'Cümlenin Türkçesi eklenmemiş')}</p></div>` : '<p class="soft">Bu kelime için örnek cümle eklenmemiş.</p>'}</div>`;
}
function startSession(questions, title, back, target) {
  const qs = shuffle(questions.filter(q => q.type !== 'mc' || q.opts)).map(q => ({...q, left: 0, tried: false}));
  if (!qs.length) return toast('Bu çalışma için yeterli veri yok. Test için en az 2 farklı seçenek gerekir.');
  const queue = [...qs], total = qs.length, lex = lexicon(), missed = new Set();
  const know = db.settings.knowTimes, miss = db.settings.missTimes, targets = [].concat(target || []);
  let right = 0, done = 0, q;
  const grade = (ok) => {
    const first = !q.tried; q.tried = true;
    if (first && ok) right++;
    if (!ok) missed.add(q);
    const today = logToday(); today.answers++;
    if (!ok) {
      today.wrong++;
      const k = q.it && norm(q.it.en);
      if (k) db.miss[k] = {en: q.it.en, tr: q.it.tr || '', n: (db.miss[k]?.n || 0) + 1};
    }
    save();
    const w = q.it?.ref;
    if (w) {
      // Aralık yalnızca ilk cevapta büyür; yanlış cevap her zaman sıfırlar
      w.seen++; w.studied = Date.now();
      if (!ok) { w.box = 0; w.due = day(); w.wrong++; }
      else { w.right++; if (first && !missed.has(q)) { w.box = Math.min(w.box + 1, 5); w.due = day([0, 1, 3, 7, 14, 30][w.box]); } }
      save();
    }
    // Kartlarda pekiştirme: kart ayarlanan sayıda tekrar karşıya çıkar
    if (q.type === 'card') q.left = !ok ? miss : first ? know - 1 : q.left - 1;
    if (q.left > 0) queue.splice(Math.min(3, queue.length), 0, q); else done++;
  };
  const quit = () => { badges(); back(); };
  const next = () => render();
  const head = () => `<div class="row between"><span class="soft grow">${esc(title)} · ${done}/${total} tamamlandı</span><button class="small" id="quit">✕ Bitir</button></div><div class="bar"><i style="width:${done / total * 100}%"></i></div>`;
  function finish() {
    const wrong = [...missed];
    app.innerHTML = `<div class="card"><div class="big">${right} / ${total} doğru</div><p class="soft" style="text-align:center">(ilk denemede)</p>
      <div class="row" style="justify-content:center">${wrong.length ? '<button class="primary" id="again">Yanlışları tekrar çalış</button>' : '<span>🎉 Hepsi doğru!</span>'}
      ${wrong.some(x => x.it) ? '<button id="starall">★ Yanlışları zor listeme ekle</button>' : ''}
      ${targets.length ? `<button id="repeated">🔁 ${targets.length > 1 ? `Zamanı gelen ${targets.length} not/desteyi` : db.notes.includes(targets[0]) ? 'Notu' : 'Desteyi'} tekrar edildi say</button>` : ''}<button id="quit">Geri dön</button></div></div>
      ${wrong.filter(x => x.it).map(x => detail(x.it)).join('')}`;
    on({'#again': () => startSession(wrong, title, back, target), '#quit': quit,
      '#starall': el => { wrong.filter(x => x.it).forEach(x => setMark(x.it, true)); el.disabled = true; app.querySelectorAll('[data-star]').forEach(x => { x.classList.add('marked'); x.textContent = starText(true, x.dataset.label); }); toast('Zor listenize eklendi.'); },
      '#repeated': el => markRepeated(targets, () => el.disabled = !el.disabled)});
  }
  function render() {
    q = queue.shift();
    scrollTo(0, 0);
    if (!q) return finish();
    const nextBtn = '<button class="primary wide" id="next">Sonraki ›</button>';
    const feedback = (ok, text, extra) => {
      app.querySelector('#after').innerHTML = `<div class="fb ${ok ? 'ok' : 'bad'}">${ok ? '✓ Doğru' : '✗ Yanlış'}${text ? ' — ' + esc(text) : ''}</div>${nextBtn}${extra || ''}`;
      on({'#next': next});
    };
    const sentenceInfo = b => `<div class="detail"><p>🇬🇧 ${esc(sentenceText(b))} ${speakBtn(sentenceText(b))}</p><p class="soft">🇹🇷 ${esc(b.tr || 'Cümlenin Türkçesi eklenmemiş')}</p></div>`;
    if (q.type === 'card') {
      const times = n => n > 0 ? `${n} kez daha gelecek` : 'bu kart tamamlanır';
      app.innerHTML = head() + `<div class="card flash" id="face">${q.tried ? `<div class="soft">Pekiştirme · kalan ${q.left}</div>` : ''}<div class="big">${show(q.front)}</div><div style="text-align:center">${q.say ? speakBtn(q.say) : ''}</div></div>
        <button class="primary wide" id="flip">👁 Cevabı göster</button>
        <div id="back" hidden><div class="card"><div class="big answer">${show(q.back)}</div>${q.it ? detail(q.it) : ''}${q.it ? `<div style="text-align:center">${starBtn(q.it, true)}</div>` : ''}</div>
        <div class="rate"><button class="no" id="no">✗ Bilemedim<small>${times(miss)}</small></button><button class="yes" id="yes">✓ Bildim<small>${times(q.tried ? q.left - 1 : know - 1)}</small></button></div></div>`;
      const flip = () => { app.querySelector('#flip').hidden = true; app.querySelector('#back').hidden = false; };
      on({'#flip': flip, '#face': (el, e) => { if (!e.target.closest('button')) flip(); }, '#yes': () => { grade(true); next(); }, '#no': () => { grade(false); next(); }});
    } else if (q.type === 'mc') {
      app.innerHTML = head() + `<div class="card"><div class="big">${show(q.prompt)}</div>${q.say ? `<div style="text-align:center">${speakBtn(q.say)}</div>` : ''}
        ${q.hint ? (q.hideHint ? `<button class="small" id="hint">İpucu: Türkçesi</button><p class="soft" id="hinttext" hidden>${esc(q.hint)}</p>` : `<p class="soft" style="text-align:center">${esc(q.hint)}</p>`) : ''}
        <div class="opts">${q.opts.map((o, k) => `<button data-o="${k}">${show(o)}</button>`).join('')}</div><div id="after"></div></div>`;
      on({'#hint': () => app.querySelector('#hinttext').hidden = false, '[data-o]': el => {
        const ok = q.opts[el.dataset.o] === q.answer;
        app.querySelectorAll('[data-o]').forEach(b => {
          const o = q.opts[b.dataset.o]; b.disabled = true; if (o === q.answer) b.classList.add('ok');
          b.insertAdjacentHTML('beforeend', `<span class="mean">${esc(counterpart(q, o, lex) || 'karşılığı eklenmemiş')}</span>`);
        });
        if (!ok) el.classList.add('bad');
        grade(ok); feedback(ok, '', detail(q.it) + starBtn(q.it, true));
      }});
    } else if (q.type === 'write') {
      app.innerHTML = head() + `<div class="card"><div class="big">${esc(q.prompt)}</div><div id="write"><input id="ans" placeholder="İngilizcesini yazın" autocomplete="off" autocapitalize="off" spellcheck="false">
        <button type="button" class="primary wide" id="checkwrite">Kontrol et</button></div><div id="after"></div></div>`;
      app.querySelector('#ans').focus();
      onSubmit(app.querySelector('#write'), app.querySelector('#checkwrite'), () => {
        const input = app.querySelector('#ans'); if (input.disabled) return;
        const ok = norm(input.value) === norm(q.answer);
        input.disabled = true; app.querySelector('#checkwrite').hidden = true; grade(ok); feedback(ok, q.answer.replace(/_/g, ' '), detail(q.it) + starBtn(q.it, true));
      });
    } else if (q.type === 'find') {
      app.innerHTML = head() + `<div class="card"><p><b>${q.label}</b></p><div class="paint sentence">${q.b.tokens.map((t, k) => `<button data-i="${k}">${show(t.w)}</button>`).join('')}</div>
        <button class="primary" id="check">Kontrol et</button><div id="after"></div></div>`;
      let checked = false;
      on({'[data-i]': el => { if (!checked) el.classList.toggle('picked'); }, '#check': el => {
        checked = true; el.hidden = true;
        const ok = q.b.tokens.every((t, k) => t[q.key] === app.querySelector(`[data-i="${k}"]`).classList.contains('picked'));
        grade(ok); feedback(ok, q.b.tokens.filter(t => t[q.key]).map(t => t.w.replace(/_/g, ' ')).join(' '), sentenceInfo(q.b));
      }});
    } else {
      const words = q.b.tokens.map(t => t.w.replace(/_/g, ' '));
      let bank = shuffle(words.map((w, k) => k)); const chosen = []; let finished = false, header = head();
      const draw = () => {
        app.innerHTML = header + `<div class="card"><p><b>Kelimeleri doğru sıraya dizin</b></p>${q.b.tr ? `<p class="soft">${esc(q.b.tr)}</p>` : ''}
          <div class="wrap">${chosen.map(k => `<button data-un="${k}">${esc(words[k])}</button>`).join('')}</div><hr style="border-color:var(--line)">
          <div class="wrap">${bank.map(k => `<button data-add="${k}">${esc(words[k])}</button>`).join('')}</div><div id="after"></div></div>`;
        on({'#quit': quit, '[data-add]': el => { const k = +el.dataset.add; bank = bank.filter(x => x !== k); chosen.push(k); draw(); },
          '[data-un]': el => { if (finished) return; const k = +el.dataset.un; chosen.splice(chosen.indexOf(k), 1); bank.push(k); draw(); }});
        if (!bank.length) { finished = true; const ok = chosen.map(k => words[k]).join(' ') === words.join(' '); grade(ok); feedback(ok, '', sentenceInfo(q.b)); }
      };
      draw();
      return;
    }
    app.querySelector('#quit').onclick = quit;
  }
  render();
}
const modeButtons = (modes, source, all, prefix) => Object.entries(modes).map(([k, m]) => {
  const count = m.make(source, all).filter(q => q.type !== 'mc' || q.opts).length;
  return `<button data-mode="${prefix}${k}" ${count ? '' : 'disabled'}>${m.name}<div class="soft">${count} soru</div></button>`;
}).join('');
const cardSettingsHTML = () => {
  const sel = (key, max) => `<select data-set="${key}">${Array.from({length: max}, (_, i) => `<option ${db.settings[key] === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('')}</select>`;
  return `<div class="card"><b>🃏 Kart tekrar ayarı</b><label>“Bilemedim” dersem kart kaç kez daha gelsin?</label>${sel('missTimes', 6)}
    <label>İlk seferde “Bildim” dersem kart toplam kaç kez gelsin?</label>${sel('knowTimes', 5)}
    <p class="soft">Bir kartı tekrar sırasında yine bilemezseniz sayaç baştan başlar.</p></div>`;
};
const bindSettings = () => app.querySelectorAll('select[data-set]').forEach(el => el.onchange = () => { db.settings[el.dataset.set] = +el.value; save(); });

function viewPractice(n) {
  const items = noteItems(n), blocks = n.blocks.filter(b => b.tokens.length), all = pool();
  const render = () => {
    app.innerHTML = `<a class="soft" href="#/not/${n.id}">‹ Nota dön</a><h1>Egzersiz: ${esc(n.title || 'Başlıksız not')}</h1>
      <h2>Cümle çalışması</h2><div class="modes">${modeButtons(SENTENCE_MODES, blocks, all, 's:')}</div>
      <h2>Kelime çalışması</h2><div class="modes">${modeButtons(MODES, items, all, 'w:')}</div>
      <p class="soft">Soluk görünen çalışmalar için notta ilgili bilgi (Türkçe anlam, eş anlamlı, özne/yüklem boyası) eksik.</p>`;
    on({'[data-mode]': el => {
      const [type, k] = el.dataset.mode.split(':');
      const m = (type === 's' ? SENTENCE_MODES : MODES)[k];
      startSession(m.make(type === 's' ? blocks : items, all), m.name, render, n);
    }});
  };
  render();
}

/* ---------- kelime desteleri ---------- */
const picked = new Set();
let filter = 'all', deckFilter = 'all';
const STATUS = {new: 'Yeni', learning: 'Öğreniliyor', known: 'Öğrenildi'};
const statusOf = w => !w.seen ? 'new' : w.box >= 3 ? 'known' : 'learning';
function statusBar(words) {
  const c = {new: 0, learning: 0, known: 0};
  words.forEach(w => c[statusOf(w)]++);
  return `<div class="stat">${Object.keys(c).map(k => `<i class="${k}" style="flex:${c[k]}"></i>`).join('')}</div>
    <div class="soft">Yeni ${c.new} · Öğreniliyor ${c.learning} · Öğrenildi ${c.known}</div>`;
}
const FILTERS = {all: ['Tüm kelimeler', () => true], due: ['Tekrar vakti gelen kelimeler', w => w.seen > 0 && w.due <= day()], hard: ['Yanlış yaptıklarım', w => w.wrong > 0 && w.box < 3],
  star: ['★ Zor işaretlediklerim', w => isMarked(w.en)], new: ['Yeni (hiç çalışılmamış)', w => statusOf(w) === 'new'], learning: ['Öğreniliyor', w => statusOf(w) === 'learning'], known: ['Öğrenildi', w => statusOf(w) === 'known']};
function viewDecks() {
  const decks = [...db.decks].sort((a, b) => byName(a.name, b.name));
  for (const id of picked) if (!db.decks.some(d => d.id === id)) picked.delete(id);
  const chosen = () => (picked.size ? decks.filter(d => picked.has(d.id)) : decks).flatMap(d => d.words).filter(FILTERS[filter][1]).map(deckItem);
  const items = chosen(), all = pool(), marked = markedItems().length;
  app.innerHTML = `<div class="row between"><h1>Kelime destelerim</h1><button class="primary" id="new">+ Yeni gün</button></div>
    ${dueBanner()}
    <a class="card item" href="#/zor">★ <b>Zorlandığım / karıştırdığım kelimeler</b> <span class="soft">(${marked}) ›</span></a>
    ${decks.map(d => sec('deck:' + d.id, false, `${esc(d.name)}${isDue(d) ? ' ⏰' : ''}${picked.has(d.id) ? ' ✓' : ''}`, `
      <div class="row between"><div class="grow soft">${d.words.length} kelime</div>${repBox('d', d)}</div>${statusBar(d.words)}
      <label class="pick"><input type="checkbox" data-pick="${d.id}" ${picked.has(d.id) ? 'checked' : ''}> Aşağıdaki çalışmaya bu desteyi seç</label>
      <a class="btn primary" href="#/deste/${d.id}">Desteyi aç ›</a>`, 'card')).join('') || '<p class="soft">Henüz deste yok.</p>'}
    <h2>Çalış (${picked.size ? picked.size + ' seçili deste' : 'tüm desteler'})</h2>
    <select id="filter">${Object.entries(FILTERS).map(([k, f]) => `<option value="${k}">${f[0]}</option>`).join('')}</select>
    <p class="soft">${items.length} kelime</p><div class="modes">${modeButtons(MODES, items, all, '')}</div>`;
  app.querySelector('#filter').value = filter;
  app.querySelector('#filter').onchange = e => { filter = e.target.value; rerender(viewDecks); };
  app.querySelectorAll('[data-pick]').forEach(c => c.onchange = () => { c.checked ? picked.add(c.dataset.pick) : picked.delete(c.dataset.pick); rerender(viewDecks); });
  bindRep(viewDecks);
  on({
    '#new': () => ask('Yeni deste', [{label: 'Deste adı', value: `${db.decks.length + 1}. Gün`}], ([name]) => {
      if (!name) return false;
      const d = {id: uid(), name, words: [], updated: Date.now(), rep: cleanRep(null, day(), db.settings.every)}; db.decks.push(d); save(); location.hash = '#/deste/' + d.id;
    }),
    '[data-mode]': el => { const m = MODES[el.dataset.mode]; startSession(m.make(chosen(), all), m.name, viewDecks, picked.size === 1 ? db.decks.find(d => picked.has(d.id)) : null); }
  });
}

// Zor listesi: destedeki güncel hali varsa onu kullan
function markedItems() {
  const current = new Map();
  for (const x of pool()) if (!current.has(norm(x.en))) current.set(norm(x.en), x);
  return Object.entries(db.marks).filter(([, m]) => m.on).map(([k, m]) => current.get(k) || deckItem({...m}))
    .map(x => x.ref && !db.decks.some(d => d.words.includes(x.ref)) ? {...x, ref: undefined} : x);
}
function viewMarked() {
  const items = markedItems(), all = pool();
  app.innerHTML = `<a class="soft" href="#/kelimeler">‹ Desteler</a><h1>★ Zor kelimelerim</h1>
    <p class="soft">Testlerde, kartlarda, notlarda ve destelerde ☆ düğmesine basarak ekleyin; ★ düğmesiyle çıkarın.</p>
    ${items.length ? `<div class="modes">${modeButtons(MODES, items, all, '')}</div><h2>Liste (${items.length})</h2>
      ${items.map(x => `<div class="card"><div class="row between"><div class="grow">${chip(x.en, x.tr, 'main')} ${speakBtn(x.en)}</div>${starBtn(x)}</div>
      ${sec('z:' + norm(x.en), false, 'Eş anlamlılar ve cümle', detail(x), 'sub')}</div>`).join('')}` : '<p class="soft">Henüz işaretlenmiş kelime yok.</p>'}`;
  on({'.chip': el => { const m = el.querySelector('.mean'); m.hidden = !m.hidden; },
    '[data-mode]': el => { const m = MODES[el.dataset.mode]; startSession(m.make(markedItems(), all), 'Zor kelimeler · ' + m.name, viewMarked); }});
}

function wordForm(d, w) {
  ask(w ? 'Kelimeyi düzenle' : 'Kelime ekle', [
    {label: 'İngilizce kelime', value: w?.en}, {label: 'Türkçesi', value: w?.tr},
    {label: 'Eş anlamlıları (virgülle ayırın; Türkçesiyle: large: geniş / büyük, huge: kocaman)', value: w?.syn},
    {label: 'Bağlam içinde kullanımı (İngilizce cümle)', value: w?.ctx, area: 2},
    {label: 'Cümlenin Türkçesi', value: w?.ctxTr, area: 2}
  ], ([en, tr, syn, ctx, ctxTr]) => {
    if (!en || !tr) { toast('İngilizce kelime ve Türkçesi gerekli.'); return false; }
    if (w) {
      const wasMarked = isMarked(w.en), old = norm(w.en);
      Object.assign(w, {en, tr, syn, ctx, ctxTr});
      if (wasMarked) { if (old !== norm(en)) db.marks[old] = {...db.marks[old], on: false, updated: Date.now()}; setMark(deckItem(w), true); }
    } else {
      if (d.words.some(x => norm(x.en) === norm(en))) { toast('Bu kelime destede zaten var.'); return false; }
      d.words.push(newWord({en, tr, syn, ctx, ctxTr}));
    }
    touch(d); viewDeck(d);
    if (!w) toast(`“${en}” eklendi.`);
  });
}
function setStatus(w, status) {
  if (status === 'new') Object.assign(w, {seen: 0, box: 0, right: 0, wrong: 0, due: day()});
  else Object.assign(w, {seen: Math.max(w.seen, 1), box: status === 'known' ? 4 : 1, due: day(status === 'known' ? 14 : 0)});
  w.studied = Date.now(); save();
}
let lastDeck = '';
function viewDeck(d) {
  if (d.id !== lastDeck) { lastDeck = d.id; deckFilter = 'all'; }
  const shown = d.words.map((w, i) => [w, i]).filter(([w]) => FILTERS[deckFilter][1](w));
  app.innerHTML = `<a class="soft" href="#/kelimeler">‹ Desteler</a><div class="row between"><h1 class="grow">${esc(d.name)}</h1>${repBox('d', d)}</div>
    <div class="row"><button class="primary" id="add">+ Kelime ekle</button><button id="bulk">Toplu ekle</button><button id="study">🎯 Bu desteyi çalış</button></div>
    <div class="card" style="margin-top:12px"><b>Öğrenme durumu</b>${statusBar(d.words)}
      <select id="dfilter" style="margin-top:8px" aria-label="Süz">${Object.entries(FILTERS).map(([k, f]) => `<option value="${k}">${f[0]} (${d.words.filter(f[1]).length})</option>`).join('')}</select></div>
    <p class="soft">Türkçesini görmek için kelimeye dokunun.</p>
    ${shown.map(([w, i]) => `<div class="card" data-wi="${i}">
      <div class="row between"><div class="row grow">${chip(w.en, w.tr, 'main')}${parseSyn(w.syn).map(p => `<span class="sep">=</span>${chip(p.en, p.tr || knownMeaning(p.en))}`).join('')}${speakBtn(w.en)}</div>${starBtn(deckItem(w))}</div>
      ${w.ctx ? `<p>${esc(w.ctx)}</p>` : ''}${w.ctxTr ? sec('c:' + w.id, false, 'Cümlenin Türkçesi', `<p class="soft">${esc(w.ctxTr)}</p>`, 'sub') : ''}
      <div class="row" style="margin-top:8px"><select class="status ${statusOf(w)}" data-status aria-label="Öğrenme durumu">${Object.entries(STATUS).map(([k, t]) => `<option value="${k}" ${statusOf(w) === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <span class="soft grow">✓ ${w.right} · ✗ ${w.wrong}</span><button class="small" data-edit>Düzenle</button><button class="small danger" data-del>Sil</button></div></div>`).join('') || '<p class="soft">Bu süzgeçte kelime yok.</p>'}
    <div class="row" style="margin-top:20px"><button class="small" id="rename">Desteyi yeniden adlandır</button><button class="small danger" id="remove">Desteyi sil</button></div>`;
  const word = el => d.words[el.closest('[data-wi]').dataset.wi];
  bindRep(() => viewDeck(d));
  app.querySelector('#dfilter').value = deckFilter;
  app.querySelector('#dfilter').onchange = e => { deckFilter = e.target.value; rerender(() => viewDeck(d)); };
  app.querySelectorAll('[data-status]').forEach(el => el.onchange = () => { setStatus(word(el), el.value); rerender(() => viewDeck(d)); });
  on({
    '.chip': el => { const m = el.querySelector('.mean'); m.hidden = !m.hidden; },
    '[data-edit]': el => wordForm(d, word(el)),
    '[data-del]': el => { const w = word(el); confirmBox(`“${w.en}” silinsin mi?`, () => { d.words.splice(d.words.indexOf(w), 1); touch(d); rerender(() => viewDeck(d)); }); },
    '#add': () => wordForm(d),
    '#bulk': () => ask('Toplu ekle', [{label: 'Her satıra bir kelime: ingilizce ; türkçe ; eş anlamlılar ; cümle ; cümlenin türkçesi (son üçü isteğe bağlı)', area: 9, ph: 'achieve ; başarmak ; accomplish: başarmak, attain: ulaşmak\nrapid ; hızlı ; fast'}], ([text]) => {
      let added = 0; const bad = [];
      for (const line of text.split('\n').filter(l => l.trim())) {
        const [en, tr, syn = '', ctx = '', ctxTr = ''] = line.split(/[;\t]/).map(x => x.trim());
        if (!en || !tr || d.words.some(x => norm(x.en) === norm(en))) { bad.push(line); continue; }
        d.words.push(newWord({en, tr, syn, ctx, ctxTr})); added++;
      }
      touch(d); viewDeck(d);
      toast(`${added} kelime eklendi.` + (bad.length ? ` ${bad.length} satır atlandı (eksik veya zaten var): ${bad[0]}` : ''));
    }, 'Ekle'),
    '#study': () => { picked.clear(); picked.add(d.id); filter = 'all'; location.hash = '#/kelimeler'; },
    '#rename': () => ask('Deste adı', [{label: 'Ad', value: d.name}], ([name]) => { if (!name) return false; d.name = name; touch(d); viewDeck(d); }),
    '#remove': () => confirmBox('Deste ve içindeki tüm kelimeler silinsin mi?', () => { db.decks = db.decks.filter(x => x !== d); save(); badges(); location.hash = '#/kelimeler'; })
  });
}

/* ---------- bugünün çalışması ---------- */
const SOURCES = {notes: 'Zamanı gelen notlar', decks: 'Zamanı gelen desteler', words: 'Tekrar vakti gelen kelimeler', star: '★ Zor kelimelerim'};
const sources = new Set(Object.keys(SOURCES));
function todayData() {
  const notes = db.notes.filter(isDue), decks = db.decks.filter(isDue);
  const by = {notes: notes.flatMap(noteItems), decks: decks.flatMap(d => d.words.map(deckItem)),
    words: db.decks.flatMap(d => d.words).filter(FILTERS.due[1]).map(deckItem), star: markedItems()};
  // Deste kelimeleri önce: ilerleme onların üzerine kaydedilir
  const items = uniq(['decks', 'words', 'star', 'notes'].filter(k => sources.has(k)).flatMap(k => by[k]), x => norm(x.en));
  const blocks = sources.has('notes') ? notes.flatMap(n => n.blocks.filter(b => b.tokens.length)) : [];
  const targets = [...(sources.has('notes') ? notes : []), ...(sources.has('decks') ? decks : [])];
  return {by, items, blocks, targets};
}
function viewToday() {
  const {by, items, blocks, targets} = todayData(), all = pool();
  const make = k => k === 'card' ? [...MODES.card.make(items), ...SENTENCE_MODES.sTr.make(blocks)] : MODES[k].make(items, all);
  const modes = [['card', '🃏 Kartlarla başla'], ['cardTr', '🃏 Kart: TR → EN'], ['mcTr', '✅ Test: Türkçesi'], ['syn', '🔁 Test: Eş anlamlı']];
  app.innerHTML = `<h1>Bugünün çalışması</h1>${backupBanner()}
    <div class="card">${Object.entries(SOURCES).map(([k, t]) => `<label class="pick"><input type="checkbox" data-src="${k}" ${sources.has(k) ? 'checked' : ''}> ${t} <span class="soft">(${by[k].length} kelime)</span></label>`).join('')}</div>
    <p class="soft">${items.length} kelime, ${blocks.filter(b => b.tr).length} cümle hazır.</p>
    <div class="modes">${modes.map(([k, name]) => { const c = make(k).filter(q => q.type !== 'mc' || q.opts).length; return `<button data-today="${k}" ${c ? '' : 'disabled'} class="${k === 'card' && c ? 'primary' : ''}">${name}<div class="${k === 'card' && c ? '' : 'soft'}">${c} soru</div></button>`; }).join('')}</div>
    ${items.length || blocks.length ? '' : '<p>🎉 Bugün için bekleyen bir şey yok.</p>'}
    <a class="card item" href="#/ozet" style="margin-top:16px">📊 <b>Çalışma özetim</b> ›</a>`;
  app.querySelectorAll('[data-src]').forEach(c => c.onchange = () => { c.checked ? sources.add(c.dataset.src) : sources.delete(c.dataset.src); rerender(viewToday); });
  bindBackupBanner();
  on({'[data-today]': el => startSession(make(el.dataset.today), 'Bugünün çalışması', viewToday, targets)});
}

/* ---------- çalışma özeti ---------- */
const studied = d => { const v = db.log[d]; return !!v && (v.answers > 0 || v.reps > 0); };
function viewSummary() {
  const week = Array.from({length: 7}, (_, i) => day(i - 6));
  const sum = k => week.reduce((t, d) => t + (db.log[d]?.[k] || 0), 0);
  let streak = 0;
  for (let i = studied(day()) ? 0 : -1; studied(day(i)); i--) streak++;
  const answers = sum('answers'), wrong = sum('wrong'), max = Math.max(1, ...week.map(d => db.log[d]?.answers || 0));
  const hard = Object.values(db.miss).sort((a, b) => b.n - a.n).slice(0, 10);
  app.innerHTML = `<a class="soft" href="#/bugun">‹ Bugün</a><h1>Çalışma özetim</h1>
    <div class="card"><b>Son 7 gün</b><p>${week.filter(studied).length} / 7 gün çalışıldı · Kesintisiz seri: ${streak} gün</p>
      <p>${answers} cevap · doğru oranı ${answers ? '%' + Math.round((answers - wrong) / answers * 100) : '—'} · ${sum('reps')} not/deste tekrarı</p>
      <div class="days">${week.map(d => `<div><span class="soft">${db.log[d]?.answers || 0}</span><i style="height:${(db.log[d]?.answers || 0) / max * 60 + 3}px" class="${studied(d) ? 'on' : ''}"></i><span class="soft">${new Date(d + 'T12:00').toLocaleDateString('tr', {weekday: 'short'})}</span></div>`).join('')}</div></div>
    <div class="card"><b>En çok karıştırdığım kelimeler</b>${hard.map(h => `<div class="row between" style="margin-top:8px"><div class="grow"><b>${show(h.en)}</b> <span class="soft">${esc(h.tr)} · ${h.n} yanlış</span></div>${starBtn({en: h.en, tr: h.tr, synPairs: [], ...pool().find(x => norm(x.en) === norm(h.en))})}</div>`).join('') || '<p class="soft">Henüz yanlış cevap yok.</p>'}</div>
    <p class="soft">Özet, bu sürümden itibaren yaptığınız çalışmalardan oluşur.</p>`;
}

/* ---------- yedek uyarısı ---------- */
const DAY_MS = 864e5;
function backupBanner() {
  const days = db.settings.backupDays;
  if (!days || Date.now() - (db.lastBackup || db.firstUse) < days * DAY_MS) return '';
  const text = db.lastBackup ? `Son yedeğiniz ${Math.floor((Date.now() - db.lastBackup) / DAY_MS)} gün önce.` : 'Henüz hiç yedek almadınız.';
  return `<div class="card banner row between"><div class="grow">💾 ${text}</div><button class="small" data-gobackup>Yedek al</button></div>`;
}
const bindBackupBanner = () => on({'[data-gobackup]': () => location.hash = '#/yedek'});
const backedUp = () => { db.lastBackup = Date.now(); save(); };

/* ---------- takvim ---------- */
// Her not/deste için, zamanında tekrar edildiği varsayılarak sıradaki 5 tarih
function calendarDates(o) {
  if (!o.rep.next) return [];
  const l = intervals(everyOf(o)); let d = o.rep.next < day() ? day(1) : o.rep.next;
  const out = [d];
  for (let k = 1; k < 5 && l.length; k++) out.push(d = addDays(d, l[Math.min(o.rep.count + k, l.length - 1)]));
  return out;
}
const icsText = s => String(s).replace(/\\/g, '\\\\').replace(/[;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
function icsFold(line) {
  const size = c => new TextEncoder().encode(c).length;
  let out = '', len = 0;
  for (const c of line) { if (len + size(c) > 73) { out += '\r\n '; len = 1; } out += c; len += size(c); }
  return out;
}
function buildCalendar(time) {
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const events = [...db.notes.map(o => [o, '📓 ' + (o.title || 'Başlıksız not')]), ...db.decks.map(o => [o, '🗂️ ' + o.name])].flatMap(([o, name]) =>
    calendarDates(o).map((d, k) => ['BEGIN:VEVENT', `UID:${o.id}-${k}@ingdefter`, `DTSTAMP:${stamp}`, `DTSTART:${d.replace(/-/g, '')}T${time.replace(':', '')}00`, 'DURATION:PT20M',
      `SUMMARY:${icsText('Tekrar: ' + name)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText('Tekrar: ' + name)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT']));
  return {count: events.length, text: ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ingdefter//TR', ...events.flat(), 'END:VCALENDAR'].map(icsFold).join('\r\n') + '\r\n'};
}
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], {type}));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* ---------- ayarlar ve yedek ---------- */
// İçerik, tekrar sayacı ve kelime ilerlemesi ayrı ayrı, en yeni olan kalacak şekilde birleştirilir
function mergeInto(target, incoming) {
  let added = 0, updated = 0;
  for (const x of incoming) {
    const i = target.findIndex(y => y.id === x.id);
    if (i < 0) { target.push(x); added++; continue; }
    const mine = target[i], newer = x.updated > mine.updated ? x : mine, older = newer === x ? mine : x;
    const repetition = x.rep.updated > mine.rep.updated ? x.rep : mine.rep;
    let changed = newer === x || repetition === x.rep;
    if (newer.words) for (const w of newer.words) {
      const other = older.words.find(o => o.id === w.id);
      if (other && other.studied > w.studied) { for (const k of ['box', 'due', 'wrong', 'right', 'seen', 'studied']) w[k] = other[k]; if (older === x) changed = true; }
    }
    newer.rep = repetition; target[i] = newer;
    if (changed) updated++;
  }
  return [added, updated];
}
function viewBackup() {
  app.innerHTML = `<h1>Ayarlar ve yedek</h1>
    <div class="card"><b>📅 Takvime hatırlatma</b><p class="soft">Tekrar tarihlerini takvim dosyası olarak indirip telefon takviminize ekleyin; uygulama kapalıyken de takvim uyarır. Planınız değişirse yeniden indirmeniz gerekir (eski kayıtlar takvimde kalabilir; ayrı bir takvime eklemek temizlemeyi kolaylaştırır).</p>
      <label for="caltime">Hatırlatma saati</label><input id="caltime" type="time" value="${db.settings.calTime}">
      <button id="calendar" style="margin-top:10px">Takvim dosyasını indir</button></div>
    <div class="card"><b>🔁 Genel tekrar sıklığı (not ve desteler)</b>
      <label for="every">Gün aralıkları (örn. “1, 3, 7, 14, 30”, her gün için “1”, kapatmak için “0”)</label><input id="every" value="${esc(db.settings.every)}">
      <p class="soft">İlk sayı yeni not için, sonrakiler her tekrardan sonra kullanılır; son sayı hep devam eder. Tek bir not için farklı sıklığı o notun ⚙️ düğmesinden seçersiniz.</p>
      <button id="saveevery">Kaydet</button></div>
    ${cardSettingsHTML()}
    <div class="card"><b>💾 Yedek</b><p>Notlarınız <b>yalnızca bu cihazda</b> saklanır; telefon ve bilgisayar kendiliğinden eşitlenmez.</p>
      <p class="soft">Aktarmak için: bir cihazda “Yedek indir” → dosyayı kendinize gönderin → diğer cihazda “Yedek yükle”.</p>
      <div class="row"><button class="primary" id="export">⬇️ Yedek indir</button><button id="import">⬆️ Yedek yükle</button></div>
      <input type="file" id="file" accept=".json,application/json" hidden>
      <label for="bdays">Yedek uyarısı</label><select id="bdays">${[[0, 'Kapalı'], [3, '3 günde bir'], [7, 'Haftada bir'], [14, '2 haftada bir'], [30, 'Ayda bir']].map(([v, t]) => `<option value="${v}" ${db.settings.backupDays === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <p class="soft">Son yedek: ${db.lastBackup ? new Date(db.lastBackup).toLocaleDateString('tr') : 'henüz yok'}</p>
      <p class="soft">İndirme çalışmazsa yedeği metin olarak kopyalayıp bir yere (not, e-posta) yapıştırın.</p>
      <div class="row"><button id="astext">📋 Metin olarak al</button><button id="fromtext">📥 Metinden yükle</button></div></div>
    <div class="card"><b>📲 Uygulama olarak yükleme</b>
      <p>${matchMedia('(display-mode: standalone)').matches || navigator.standalone ? '✅ Şu anda uygulama olarak açık.' : 'Şu anda tarayıcıda açık.'}</p>
      ${installPrompt ? '<button class="primary" id="install">Uygulamayı yükle</button>' : ''}<p class="soft">Android (Chrome): ⋮ menüsü → “Uygulamayı yükle” veya “Ana ekrana ekle”.<br>iPhone (Safari): Paylaş → “Ana Ekrana Ekle”.<br>Bilgisayar (Chrome/Edge): adres çubuğundaki yükle simgesi.</p></div>`;
  bindSettings();
  app.querySelector('#caltime').onchange = e => { if (e.target.value) { db.settings.calTime = e.target.value; save(); } };
  app.querySelector('#bdays').onchange = e => { db.settings.backupDays = +e.target.value; save(); };
  const file = app.querySelector('#file');
  on({
    '#install': async () => { const p = installPrompt; installPrompt = null; p.prompt(); await p.userChoice; viewBackup(); },
    '#saveevery': () => {
      const v = app.querySelector('#every').value.trim();
      if (v !== '0' && !intervals(v).length) return toast('Lütfen gün sayıları yazın, örn. 1, 3, 7');
      db.settings.every = v;
      for (const o of [...db.notes, ...db.decks]) if (!o.rep.every) {
        o.rep.next = nextFrom(o.rep.last || day(), o.rep.count, v);
      }
      save(); badges(); toast('Kaydedildi; sıradaki tekrar tarihleri güncellendi.');
    },
    '#export': () => {
      // Önizleme çerçevesinde indirme sessizce engellenebilir; o durumda yedek alındı sayma
      const framed = window.self !== window.top;
      if (!framed) backedUp();
      download(`defterim-yedek-${day()}.json`, JSON.stringify(db), 'application/json');
      if (framed) toast('Dosya inmediyse “Metin olarak al” düğmesini kullanın.');
    },
    '#calendar': () => {
      const {count, text} = buildCalendar(db.settings.calTime);
      if (!count) return toast('Takvime eklenecek tekrar tarihi yok.');
      download('defterim-tekrar.ics', text, 'text/calendar');
      toast(window.self !== window.top ? 'Dosya inmediyse uygulamayı Chrome’da veya kurulu halinden açın.' : `${count} hatırlatma içeren dosya hazırlandı.`);
    },
    '#import': () => file.click(),
    '#astext': () => {
      ask('Yedek metni', [{label: 'Metnin tamamını kopyalayın', value: JSON.stringify(db), area: 8}], () => {
        const t = modal.querySelector('#f0'); t.select();
        let ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
        if (ok) backedUp();
        toast(ok ? 'Kopyalandı.' : 'Otomatik kopyalanamadı; metni elle seçip kopyalayın.');
        return false;
      }, 'Kopyala');
    },
    '#fromtext': () => ask('Metinden yükle', [{label: 'Yedek metnini buraya yapıştırın', area: 8}], ([text]) => load(text), 'Yükle')
  });
  const load = text => {
    try {
      const raw = JSON.parse(text);
      if (!Array.isArray(raw.notes) || !Array.isArray(raw.decks)) throw 0;
      const data = clean(raw);
      const [a, b] = mergeInto(db.notes, data.notes), [c, e] = mergeInto(db.decks, data.decks);
      for (const [k, m] of Object.entries(data.marks)) if (!db.marks[k] || m.updated > db.marks[k].updated) db.marks[k] = m;
      // Aynı yedek iki kez yüklenirse sayılar katlanmasın diye büyük olan alınır
      for (const [d, v] of Object.entries(data.log)) { const m = db.log[d] || {}; db.log[d] = {answers: Math.max(v.answers, m.answers || 0), wrong: Math.max(v.wrong, m.wrong || 0), reps: Math.max(v.reps, m.reps || 0)}; }
      for (const [k, v] of Object.entries(data.miss)) if (!db.miss[k] || v.n > db.miss[k].n) db.miss[k] = v;
      save(); badges(); toast(`Yüklendi: ${a} yeni not, ${b} güncellenen not, ${c} yeni deste, ${e} güncellenen deste.`);
      return true;
    } catch (err) { toast('Bu geçerli bir yedek değil.'); return false; }
  };
  file.onchange = async () => { if (file.files[0]) load(await file.files[0].text()); file.value = ''; };
}

/* ---------- yönlendirme ---------- */
// Tarayıcı gerçek kurulum yapabildiğinde bu olayı gönderir
let installPrompt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; if (location.hash === '#/yedek') rerender(viewBackup); });
function route() {
  closeModal(); if (canSpeak) speechSynthesis.cancel();
  const [page = 'notlar', id] = location.hash.slice(2).split('/').filter(Boolean);
  const n = db.notes.find(x => x.id === id), d = db.decks.find(x => x.id === id);
  if (page === 'not' && n) viewNote(n);
  else if (page === 'duzenle' && n) viewEdit(n);
  else if (page === 'egzersiz' && n) viewPractice(n);
  else if (page === 'deste' && d) viewDeck(d);
  else if (page === 'kelimeler') viewDecks();
  else if (page === 'yedek') viewBackup();
  else if (page === 'zor') viewMarked();
  else if (page === 'aktar') viewExport(id || 'all');
  else if (page === 'bugun') viewToday();
  else if (page === 'ozet') viewSummary();
  else viewNotes();
  const tab = ['kelimeler', 'deste', 'zor'].includes(page) ? 'kelimeler' : page === 'yedek' ? 'yedek' : ['bugun', 'ozet'].includes(page) ? 'bugun' : 'notlar';
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('active', a.dataset.tab === tab));
  badges();
  scrollTo(0, 0);
}
addEventListener('hashchange', route);
let shownDay = day();
document.addEventListener('visibilitychange', () => { if (!document.hidden && day() !== shownDay) { shownDay = day(); badges(); if (['', '#/notlar', '#/kelimeler'].includes(location.hash)) route(); } });
route();
if (locked) toast('Kayıtlı veri okunamadı. Veriniz silinmedi; yaptığınız değişiklikler kaydedilmeyecek.');
navigator.storage?.persist?.();
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
