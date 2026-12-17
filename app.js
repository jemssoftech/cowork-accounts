/* CoWork Accounts — static app (GitHub Pages). Data: browser localStorage + optional GitHub repo sync (data.json). */
(function () {
  'use strict';

  const CFG = window.APP_CONFIG || {};
  const LS_DATA = 'cw_data_v1', LS_SYNC = 'cw_sync_v1', LS_AUTH = 'cw_auth_v1', LS_LASTP = 'cw_lastpartner';

  // ---------- helpers ----------
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const z = n => String(n).padStart(2, '0');
  const ymd = (d = new Date()) => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  const curMonth = () => ymd().slice(0, 7);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const num = v => { const n = parseFloat(String(v ?? '').replace(/[,\s₹]/g, '')); return isFinite(n) ? n : 0; };
  // Indian-style amount in words (lakh / crore) so a missing or extra zero is easy to spot
  function inWords(n) {
    n = Math.floor(n); if (!n || n < 0) return '';
    const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const two = x => x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? ' ' + a[x % 10] : '');
    const three = x => (x >= 100 ? a[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' : '') : '') + (x % 100 ? two(x % 100) : '');
    const cr = Math.floor(n / 1e7); n %= 1e7; const lk = Math.floor(n / 1e5); n %= 1e5; const th = Math.floor(n / 1e3); n %= 1e3;
    const p = [];
    if (cr) p.push(three(cr) + ' Crore'); if (lk) p.push(two(lk) + ' Lakh'); if (th) p.push(two(th) + ' Thousand'); if (n) p.push(three(n));
    return p.join(' ') + ' Rupees';
  }
  const r2 = n => Math.round(n * 100) / 100;
  const inr = n => (n < 0 ? '-₹' : '₹') + Math.abs(r2(n)).toLocaleString('en-IN');
  const monthLabel = m => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleString('en-IN', { month: 'short', year: 'numeric' }); };
  const lastDay = m => { const [y, mo] = m.split('-').map(Number); return ymd(new Date(y, mo, 0)); };
  const fmtDate = d => { if (!d) return ''; const [y, m, dd] = d.split('-').map(Number); return new Date(y, m - 1, dd).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }); };
  async function sha256(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // ---------- icons (Lucide, MIT) ----------
  const ICONS = {
    home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    settings: '<path d="M4 21v-7"/><path d="M4 10V3"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M20 21v-5"/><path d="M20 12V3"/><path d="M2 14h4"/><path d="M10 8h4"/><path d="M18 16h4"/>',
    wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    in: '<path d="M17 7 7 17"/><path d="M17 17H7V7"/>',
    out: '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
    transfer: '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    pencil: '<path d="M21.17 6.81a2.83 2.83 0 0 0-4-4L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z"/><path d="m15 5 4 4"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6"/><path d="M14 11v6"/>'
  };
  const ic = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;
  $$('[data-icon]').forEach(el => el.innerHTML = ic(el.dataset.icon));

  // toast(msg) — or toast(msg, undoFn) to show an "Undo" button for 7 seconds
  function toast(msg, undo) {
    const t = $('#toast');
    t.innerHTML = `<span>${esc(msg)}</span>` + (undo ? '<button type="button" class="toast-undo">Undo</button>' : '');
    t.classList.toggle('has-action', !!undo);
    if (undo) t.querySelector('.toast-undo').onclick = () => { clearTimeout(toast._t); t.classList.remove('show'); undo(); };
    t.classList.add('show'); clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('show'), undo ? 7000 : 2200);
  }

  // ---------- data ----------
  const DEFAULT_CATS = ['Rent', 'Electricity', 'Internet', 'Cleaning / Housekeeping', 'Maintenance / Repair', 'Tea / Coffee / Water', 'Staff Salary', 'Stationery', 'Furniture / Equipment', 'Marketing', 'Other'];
  function defaultData() {
    return {
      version: 1,
      settings: {
        updatedAt: 0,
        businessName: 'My Co-Working',
        partners: [
          { id: 'p1', name: 'Partner 1', share: 1 },
          { id: 'p2', name: 'Partner 2', share: 1 },
          { id: 'p3', name: 'Partner 3', share: 1 }
        ],
        categories: DEFAULT_CATS.slice()
      },
      coworkers: [],
      txns: []
    };
  }
  function normalize(d) {
    const def = defaultData();
    d.settings = Object.assign({}, def.settings, d.settings || {});
    d.coworkers = Array.isArray(d.coworkers) ? d.coworkers : [];
    d.txns = Array.isArray(d.txns) ? d.txns : [];
    return d;
  }
  function loadLocal() { try { const d = JSON.parse(localStorage.getItem(LS_DATA)); if (d && d.settings) return normalize(d); } catch (e) { } return defaultData(); }
  function saveLocal() { localStorage.setItem(LS_DATA, JSON.stringify(DB)); }

  let DB = loadLocal();
  let SYNC = Object.assign({ owner: '', repo: '', branch: 'main', path: 'data.json', token: '' }, JSON.parse(localStorage.getItem(LS_SYNC) || '{}'));
  const state = { view: 'home', month: curMonth(), filter: 'all' };

  const live = a => a.filter(x => !x.deleted);
  const partners = () => DB.settings.partners;
  const pName = id => (partners().find(p => p.id === id) || {}).name || '—';
  const cwById = id => DB.coworkers.find(c => c.id === id);
  const lastPartner = () => { const p = localStorage.getItem(LS_LASTP); return partners().some(x => x.id === p) ? p : ''; };

  function commit(msg) { saveLocal(); render(); if (msg) toast(msg); syncNow(); }
  function upsert(list, obj) {
    obj.updatedAt = Date.now();
    const i = DB[list].findIndex(x => x.id === obj.id);
    if (i >= 0) DB[list][i] = obj; else DB[list].push(obj);
  }
  function softDelete(list, id) { const x = DB[list].find(x => x.id === id); if (x) { x.deleted = true; x.updatedAt = Date.now(); } }

  // merge two copies (used by sync & import): newest record wins, deletions kept as tombstones
  function mergeList(a = [], b = []) {
    const m = new Map(); a.forEach(x => m.set(x.id, x));
    b.forEach(y => { const x = m.get(y.id); if (!x || (y.updatedAt || 0) > (x.updatedAt || 0)) m.set(y.id, y); });
    return [...m.values()];
  }
  function mergeData(local, remote) {
    remote = normalize(remote);
    return {
      version: 1,
      settings: (remote.settings.updatedAt || 0) > (local.settings.updatedAt || 0) ? remote.settings : local.settings,
      coworkers: mergeList(local.coworkers, remote.coworkers),
      txns: mergeList(local.txns, remote.txns)
    };
  }

  // ---------- calculations ----------
  function monthTxns(m) { return live(DB.txns).filter(t => (t.date || '').startsWith(m)); }

  function summary(m) {
    const tx = monthTxns(m);
    let inc = 0, exp = 0; const per = {}, cats = {};
    partners().forEach(p => per[p.id] = { received: 0, spent: 0, tin: 0, tout: 0 });
    for (const t of tx) {
      const a = num(t.amount);
      if (t.type === 'in') { inc += a; if (per[t.partnerId]) per[t.partnerId].received += a; }
      else if (t.type === 'out') { exp += a; if (per[t.partnerId]) per[t.partnerId].spent += a; const c = t.category || 'Other'; cats[c] = (cats[c] || 0) + a; }
      else if (t.type === 'transfer') { if (per[t.partnerId]) per[t.partnerId].tout += a; if (per[t.toPartnerId]) per[t.toPartnerId].tin += a; }
    }
    const profit = inc - exp;
    const totalShare = partners().reduce((s, p) => s + num(p.share), 0) || 1;
    const rows = partners().map(p => {
      const r = per[p.id];
      const holding = r.received - r.spent - r.tout + r.tin; // cash that partner is holding for the business
      const shareAmt = profit * num(p.share) / totalShare;    // what partner should finally keep
      return Object.assign({}, p, r, { holding, shareAmt, diff: holding - shareAmt });
    });
    // who pays whom (minimum transfers)
    const give = rows.filter(r => r.diff > 0.5).map(r => ({ id: r.id, amt: r.diff })).sort((a, b) => b.amt - a.amt);
    const get = rows.filter(r => r.diff < -0.5).map(r => ({ id: r.id, amt: -r.diff })).sort((a, b) => b.amt - a.amt);
    const settle = []; let i = 0, j = 0;
    while (i < give.length && j < get.length) {
      const a = Math.min(give[i].amt, get[j].amt);
      settle.push({ from: give[i].id, to: get[j].id, amt: r2(a) });
      give[i].amt -= a; get[j].amt -= a;
      if (give[i].amt < 0.5) i++;
      if (get[j].amt < 0.5) j++;
    }
    return { inc, exp, profit, rows, settle, cats, count: tx.length };
  }

  // ---------- rent: "30 din ka mahina" ----------
  // Every month counts as 30 days and 1 day = monthly rent ÷ 30.
  // Joining on day D → you pay for the days after D:  30 − D  (join 15 → 15 din, join 10 → 20 din).
  // Joining on the 1st = full month. Leaving on day L → pay up to L. Last day of any month counts as day 30.
  // A date range "Kab se A – Kab tak B" follows the same rule, so 15 Dec–31 Dec = 15 din and 17 Dec–17 Jan = 30 din.
  const dnum = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
  const dstr = n => { const d = new Date(n * 864e5); return `${d.getUTCFullYear()}-${z(d.getUTCMonth() + 1)}-${z(d.getUTCDate())}`; };
  const nextMonth = m => { const [y, mo] = m.split('-').map(Number); return mo === 12 ? `${y + 1}-01` : `${y}-${z(mo + 1)}`; };
  const monthlyRent = c => num(c.seats) * num(c.price);
  const fmtRange = (a, b) => `${fmtDate(a)} – ${fmtDate(b)}`;
  const isLastDay = s => s === lastDay(s.slice(0, 7));
  const startPos = s => { const d = +s.slice(8); return d === 1 ? 0 : (isLastDay(s) ? 30 : Math.min(d, 30)); };
  const endPos = s => isLastDay(s) ? 30 : Math.min(+s.slice(8), 30);
  // same date next month (17 Dec → 17 Jan; 31 Jan → 28 Feb)
  const addMonthSame = s => {
    const [y, m, d] = s.split('-').map(Number); const t = new Date(Date.UTC(y, m, d));
    if (t.getUTCDate() !== d) t.setUTCDate(0);
    return dstr(t.getTime() / 864e5);
  };
  // rent-days of range [from, to] that fall in month m (0–30). Empty from/to = open ended.
  function daysInMonth30(from, to, m) {
    if (from && from.slice(0, 7) > m) return 0;
    if (to && to.slice(0, 7) < m) return 0;
    const s = from && from.slice(0, 7) === m ? startPos(from) : 0;
    const e = to && to.slice(0, 7) === m ? endPos(to) : 30;
    return Math.max(0, e - s);
  }
  // total rent-days of a range
  function rangeDays(from, to) {
    if (!from || !to || to < from) return 0;
    let n = 0; for (let m = from.slice(0, 7); m <= to.slice(0, 7); m = nextMonth(m)) n += daysInMonth30(from, to, m);
    return n;
  }

  // rent-days a coworker owes in month m (joining / leaving dates respected)
  const activeDays = (c, m) => daysInMonth30(c.startDate || '', c.endDate || '', m);
  const dueFor = (c, m) => monthlyRent(c) * activeDays(c, m) / 30;
  // weight of a date range inside month m (in "months")
  const weightIn = (from, to, m) => daysInMonth30(from, to, m) / 30;
  const periodRent = (c, from, to) => monthlyRent(c) * rangeDays(from, to) / 30;
  // how much of a payment counts for month m. Date-range payments are spread over the months they cover.
  function creditFor(t, m) {
    if (t.periodFrom && t.periodTo) {
      let total = 0;
      for (let k = t.periodFrom.slice(0, 7); k <= t.periodTo.slice(0, 7); k = nextMonth(k)) total += weightIn(t.periodFrom, t.periodTo, k);
      return total ? num(t.amount) * weightIn(t.periodFrom, t.periodTo, m) / total : 0;
    }
    return t.forMonth === m ? num(t.amount) : 0;
  }
  const paidFor = (cid, m, exceptId) => live(DB.txns).filter(t => t.type === 'in' && t.coworkerId === cid && t.id !== exceptId).reduce((s, t) => s + creditFor(t, m), 0);
  // last 'Kab tak' date already paid via date-range payments (the next range starts from it)
  function lastPaidDay(cid, exceptId) {
    const ends = live(DB.txns).filter(t => t.type === 'in' && t.coworkerId === cid && t.periodTo && t.id !== exceptId).map(t => t.periodTo).sort();
    return ends.length ? ends[ends.length - 1] : '';
  }

  function dues(m) {
    return live(DB.coworkers)
      .filter(c => activeDays(c, m) > 0)
      .map(c => {
        const days = activeDays(c, m), due = Math.round(dueFor(c, m)), paid = Math.round(paidFor(c.id, m));
        let pending = r2(due - paid); if (pending < 1) pending = 0; // ignore paise-level rounding
        return { c, due, paid, pending, days, full: days === 30 };
      })
      .sort((a, b) => (b.pending > 0) - (a.pending > 0) || a.c.name.localeCompare(b.c.name));
  }
  const isLeft = c => c.endDate && c.endDate < ymd();

  // ---------- auth ----------
  async function checkLogin(user, pass) {
    return user.trim() === CFG.username && (await sha256(pass)) === CFG.passwordHash;
  }
  const isAuthed = () => localStorage.getItem(LS_AUTH) === CFG.passwordHash;
  function showLogin() { $('#app').classList.add('hidden'); $('#login').classList.remove('hidden'); }
  function showApp() { $('#login').classList.add('hidden'); $('#app').classList.remove('hidden'); render(); syncNow(); }

  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      if (await checkLogin(f.get('user'), f.get('pass'))) { localStorage.setItem(LS_AUTH, CFG.passwordHash); e.target.reset(); $('#loginErr').textContent = ''; showApp(); }
      else $('#loginErr').textContent = 'Galat User ID ya Password';
    } catch (err) { $('#loginErr').textContent = 'Browser support nahi kar raha. https link se kholo.'; }
  });

  // ---------- GitHub sync ----------
  const syncOn = () => !!(SYNC.owner && SYNC.repo && SYNC.token && SYNC.path);
  let syncing = false, syncAgain = false;
  function setSync(text, cls) { const b = $('#sync'); $('span', b).textContent = text; b.className = 'sync ' + (cls || ''); }
  function b64encode(str) { const bytes = new TextEncoder().encode(str); let bin = ''; bytes.forEach(b => bin += String.fromCharCode(b)); return btoa(bin); }
  function b64decode(b64) { const bin = atob(b64.replace(/\s/g, '')); return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))); }
  function ghUrl() { return `https://api.github.com/repos/${encodeURIComponent(SYNC.owner)}/${encodeURIComponent(SYNC.repo)}/contents/${SYNC.path.split('/').map(encodeURIComponent).join('/')}`; }
  const ghHeaders = () => ({ 'Authorization': 'Bearer ' + SYNC.token, 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' });

  async function ghGet() {
    const res = await fetch(ghUrl() + '?ref=' + encodeURIComponent(SYNC.branch || 'main'), { headers: ghHeaders(), cache: 'no-store' });
    if (res.status === 404) return { data: null, sha: null };
    if (!res.ok) throw new Error('GitHub ' + res.status + (res.status === 401 ? ' (token galat)' : ''));
    const j = await res.json();
    return { data: JSON.parse(b64decode(j.content)), sha: j.sha };
  }
  async function ghPut(text, sha) {
    const body = { message: 'Update data ' + new Date().toISOString(), content: b64encode(text), branch: SYNC.branch || 'main' };
    if (sha) body.sha = sha;
    return fetch(ghUrl(), { method: 'PUT', headers: Object.assign({ 'Content-Type': 'application/json' }, ghHeaders()), body: JSON.stringify(body) });
  }

  async function syncNow(manual) {
    if (!syncOn()) { setSync('Local only', ''); if (manual) toast('Sync set nahi hai — Settings me GitHub details daalo'); return; }
    if (syncing) { syncAgain = true; return; }
    syncing = true; setSync('Syncing…', 'busy');
    try {
      let done = false;
      for (let attempt = 0; attempt < 4 && !done; attempt++) {
        const remote = await ghGet();
        const before = JSON.stringify(DB);
        DB = remote.data ? mergeData(DB, remote.data) : DB;
        saveLocal();
        const text = JSON.stringify(DB);
        if (remote.data && JSON.stringify(normalize(remote.data)) === text) { done = true; }
        else {
          const res = await ghPut(text, remote.sha);
          if (res.ok) done = true;
          else if (res.status !== 409 && res.status !== 422) throw new Error('GitHub save ' + res.status);
        }
        if (before !== JSON.stringify(DB)) render();
      }
      if (!done) throw new Error('Conflict, dubara try karo');
      const t = new Date();
      setSync('Synced ' + z(t.getHours()) + ':' + z(t.getMinutes()), 'ok');
      if (manual) toast('Sync ho gaya ✓');
    } catch (e) {
      setSync('Sync error', 'bad');
      if (manual) toast(e.message || 'Sync fail');
      console.warn(e);
    } finally {
      syncing = false;
      if (syncAgain) { syncAgain = false; syncNow(); }
    }
  }
  $('#sync').addEventListener('click', () => syncNow(true));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && isAuthed()) syncNow(); });

  // ---------- render ----------
  function render() {
    $('#brand').textContent = DB.settings.businessName || 'CoWork';
    $('#month').value = state.month;
    $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.view === state.view));
    const views = { home: viewHome, entries: viewEntries, coworkers: viewCoworkers, settings: viewSettings };
    $('#main').innerHTML = views[state.view]();
  }

  function txnTitle(t) {
    if (t.type === 'in') { const c = cwById(t.coworkerId); return c ? c.name : (t.source || 'Other income'); }
    if (t.type === 'out') return t.category || 'Expense';
    return `${pName(t.partnerId)} → ${pName(t.toPartnerId)}`;
  }
  function txnSub(t) {
    const bits = [fmtDate(t.date)];
    if (t.type === 'in') { bits.push('Recd: ' + pName(t.partnerId)); if (t.periodFrom && t.periodTo) bits.push('for ' + fmtRange(t.periodFrom, t.periodTo)); else if (t.forMonth) bits.push('for ' + monthLabel(t.forMonth)); }
    if (t.type === 'out') bits.push('Paid: ' + pName(t.partnerId));
    if (t.type === 'transfer') bits.push('Partner transfer');
    if (t.mode) bits.push(t.mode);
    if (t.note) bits.push(t.note);
    return bits.join(' · ');
  }
  function txnItem(t) {
    const sign = t.type === 'in' ? '+' : t.type === 'out' ? '−' : '';
    const cls = t.type === 'in' ? 'c-in' : t.type === 'out' ? 'c-out' : 'c-tr';
    return `<div class="item" data-act="edit-txn" data-id="${t.id}">
      <div class="ico ${t.type}">${ic(t.type)}</div>
      <div class="grow"><div class="t1">${esc(txnTitle(t))}</div><div class="t2">${esc(txnSub(t))}</div></div>
      <div class="amt ${cls}">${sign}${inr(num(t.amount))}</div>
      <div class="row-acts"><button type="button" class="act-btn edit" data-act="edit-txn" data-id="${t.id}" aria-label="Edit entry: ${esc(txnTitle(t))} ${inr(num(t.amount))}" title="Edit">${ic('pencil', 'sm')}</button>
      <button type="button" class="act-btn del-btn" data-act="del-txn-quick" data-id="${t.id}" aria-label="Delete entry: ${esc(txnTitle(t))} ${inr(num(t.amount))}" title="Delete">${ic('trash', 'sm')}</button></div></div>`;
  }

  function viewHome() {
    const m = state.month, s = summary(m), d = dues(m);
    const dueT = d.reduce((a, x) => a + x.due, 0), paidT = d.reduce((a, x) => a + Math.min(x.paid, x.due), 0), pendT = d.reduce((a, x) => a + x.pending, 0);
    const maxCat = Math.max(1, ...Object.values(s.cats));
    const recent = monthTxns(m).sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt)).slice(0, 5);

    return `
    <div class="actions">
      <button class="big in" data-act="new-in"><span class="bi">${ic('in','lg')}</span><span><b>Money In</b><small>Seat rent / income</small></span></button>
      <button class="big out" data-act="new-out"><span class="bi">${ic('out','lg')}</span><span><b>Money Out</b><small>Expense / kharcha</small></span></button>
    </div>

    <div class="stats">
      <div class="stat in"><div class="k">Income</div><div class="v c-in">${inr(s.inc)}</div></div>
      <div class="stat out"><div class="k">Expense</div><div class="v c-out">${inr(s.exp)}</div></div>
      <div class="stat pf"><div class="k">Profit</div><div class="v ${s.profit < 0 ? 'c-out' : ''}">${inr(s.profit)}</div></div>
    </div>

    <div class="cols"><div>
    <section class="card">
      <h3>Partners · ${monthLabel(m)}</h3>
      <div class="partners">
        ${s.rows.map(r => `
          <div class="pcard">
            <div class="row between"><span class="name">${esc(r.name)}</span>
              ${r.diff > 0.5 ? `<span class="chip give">Dena hai ${inr(r.diff)}</span>` : r.diff < -0.5 ? `<span class="chip get">Lena hai ${inr(-r.diff)}</span>` : `<span class="chip ok">${ic('check','sm')} Clear</span>`}
            </div>
            <div class="kv">
              <div>Income received<b class="c-in">${inr(r.received)}</b></div>
              <div>Expense paid<b class="c-out">${inr(r.spent)}</b></div>
              <div>Cash holding<b>${inr(r.holding)}</b></div>
              <div>Profit share<b>${inr(r.shareAmt)}</b></div>
            </div>
          </div>`).join('')}
      </div>
    </section>

    <section class="card">
      <h3>Month-end settlement <button class="link" data-act="new-transfer">${ic('transfer','sm')} Transfer</button></h3>
      ${s.count === 0 ? `<p class="muted">Is month me koi entry nahi.</p>` : s.settle.length ? s.settle.map(x => `
        <div class="settle">
          <div class="grow"><div class="who">${esc(pName(x.from))} ${ic('arrow','sm')} ${esc(pName(x.to))}</div><div class="t2">ko dena hai</div></div>
          <div class="amt">${inr(x.amt)}</div>
          <button class="btn sm primary" data-act="settle" data-from="${x.from}" data-to="${x.to}" data-amt="${x.amt}">${ic('check','sm')} Paid</button>
        </div>`).join('') : `<div class="clear-box">${ic('check')} Sab clear hai</div>`}
      <div class="note">Profit share ke hisab se: jisne zyada cash rakha hai woh dusre partner ko deta hai. "Paid" dabane par transfer entry ban jayegi aur hisab clear ho jayega.</div>
    </section>
    </div><div>

    <section class="card">
      <h3>Seat rent · ${monthLabel(m)} <span class="chip ${pendT > 0 ? 'warn' : 'get'}">Pending ${inr(pendT)}</span></h3>
      <div class="t2">Expected ${inr(dueT)} · Collected ${inr(paidT)}</div>
      <div class="progress" role="progressbar" aria-label="Rent collected" aria-valuenow="${dueT ? Math.round(paidT / dueT * 100) : 0}" aria-valuemin="0" aria-valuemax="100"><i style="width:${dueT ? (paidT / dueT * 100).toFixed(1) : 0}%"></i></div>
      ${d.length ? `<div class="list">${d.map(x => `
        <div class="item" data-act="${x.pending > 0 ? 'collect' : 'edit-cw'}" data-id="${x.c.id}">
          <div class="ico cw">${esc((x.c.name || '?')[0].toUpperCase())}</div>
          <div class="grow"><div class="t1">${esc(x.c.name)}</div><div class="t2">${x.full ? `${num(x.c.seats)} seat × ${inr(num(x.c.price))} = ${inr(x.due)}` : `${x.days}/30 din = ${inr(x.due)}`}${x.paid ? ' · paid ' + inr(x.paid) : ''}</div></div>
          ${x.pending > 0 ? `<button class="btn sm" data-act="collect" data-id="${x.c.id}">Collect ${inr(x.pending)}</button>` : `<span class="chip get">${ic('check','sm')} Paid</span>`}
        </div>`).join('')}</div>` : `<p class="muted">Koi coworker nahi. <button class="link" data-act="new-cw">${ic('plus','sm')} Add coworker</button></p>`}
    </section>

    ${Object.keys(s.cats).length ? `<section class="card"><h3>Expense by category</h3>
      ${Object.entries(s.cats).sort((a, b) => b[1] - a[1]).map(([c, v]) => `
        <div class="catrow"><div class="row between"><span>${esc(c)}</span><b>${inr(v)}</b></div><div class="bar"><i style="width:${(v / maxCat * 100).toFixed(1)}%"></i></div></div>`).join('')}
    </section>` : ''}

    <section class="card">
      <h3>Recent entries <button class="link" data-act="go" data-view="entries">See all ${ic('arrow','sm')}</button></h3>
      ${recent.length ? `<div class="list">${recent.map(txnItem).join('')}</div>` : `<p class="muted">Abhi koi entry nahi.</p>`}
    </section>
    </div></div>`;
  }

  function viewEntries() {
    const m = state.month;
    let tx = monthTxns(m);
    if (state.filter !== 'all') tx = tx.filter(t => t.type === state.filter);
    tx.sort((a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || '')));
    const s = summary(m);
    const f = (k, l) => `<button data-act="filter" data-f="${k}" class="${state.filter === k ? 'on' : ''}">${l}</button>`;
    return `
    <div class="actions">
      <button class="big in" data-act="new-in"><span class="bi">${ic('in','lg')}</span><span><b>Money In</b><small>Income</small></span></button>
      <button class="big out" data-act="new-out"><span class="bi">${ic('out','lg')}</span><span><b>Money Out</b><small>Expense</small></span></button>
    </div>
    <section class="card">
      <h3>Entries · ${monthLabel(m)} <button class="btn sm" data-act="csv-month">${ic('download','sm')} CSV</button></h3>
      <div class="t2" style="margin-bottom:10px">In ${inr(s.inc)} · Out ${inr(s.exp)} · Profit ${inr(s.profit)}</div>
      <div class="chips">${f('all', 'All')}${f('in', 'Money In')}${f('out', 'Money Out')}${f('transfer', 'Transfers')}</div>
      ${tx.length ? `<div class="list">${tx.map(txnItem).join('')}</div>` : `<div class="empty">${ic('inbox')}<div>Is month me koi entry nahi</div></div>`}
      <div class="row" style="margin-top:10px"><button class="link" data-act="new-transfer">${ic('transfer','sm')} Partner transfer</button></div>
    </section>`;
  }

  function viewCoworkers() {
    const all = live(DB.coworkers).sort((a, b) => isLeft(a) - isLeft(b) || a.name.localeCompare(b.name));
    const active = all.filter(c => !isLeft(c));
    const seats = active.reduce((s, c) => s + num(c.seats), 0);
    const monthly = active.reduce((s, c) => s + num(c.seats) * num(c.price), 0);
    return `
    <div class="stats">
      <div class="stat"><div class="k">Active</div><div class="v">${active.length}</div></div>
      <div class="stat"><div class="k">Seats</div><div class="v">${seats}</div></div>
      <div class="stat"><div class="k">Monthly</div><div class="v c-in">${inr(monthly)}</div></div>
    </div>
    <section class="card">
      <h3>Coworkers <button class="btn sm primary" data-act="new-cw">${ic('plus','sm')} Add</button></h3>
      ${all.length ? `<div class="list">${all.map(c => `
        <div class="item" data-act="edit-cw" data-id="${c.id}">
          <div class="ico cw">${esc((c.name || '?')[0].toUpperCase())}</div>
          <div class="grow">
            <div class="t1">${esc(c.name)} ${isLeft(c) ? '<span class="chip ok">Left</span>' : ''}</div>
            <div class="t2">${num(c.seats)} seat × ${inr(num(c.price))}${c.phone ? ' · ' + esc(c.phone) : ''}${c.startDate ? ' · from ' + fmtDate(c.startDate) : ''}</div>
          </div>
          <div class="amt">${inr(num(c.seats) * num(c.price))}<div class="t2" style="text-align:right">/month</div></div>
        </div>`).join('')}</div>` : `<div class="empty">Abhi koi coworker nahi.<br><br><button class="btn primary" data-act="new-cw">${ic('plus','sm')} Add coworker</button></div>`}
    </section>`;
  }

  function viewSettings() {
    const st = DB.settings;
    return `
    <section class="card">
      <h3>Business & partners</h3>
      <form data-form="settings">
        <label>Co-working name<input name="businessName" value="${esc(st.businessName)}"></label>
        ${st.partners.map((p, i) => `
          <div class="grid2">
            <label>Partner ${i + 1} name<input name="pname_${i}" value="${esc(p.name)}" required></label>
            <label>Profit share (%)<input name="pshare_${i}" type="number" step="0.01" min="0" value="${esc(p.share)}"></label>
          </div>`).join('')}
        <div class="hint">Barabar share ke liye teeno me same number rakho (jaise 1,1,1 ya 33.33).</div>
        <label>Expense categories (har line me ek)<textarea name="categories" rows="6">${esc(st.categories.join('\n'))}</textarea></label>
        <button class="btn primary block">Save</button>
      </form>
    </section>

    <section class="card">
      <h3>GitHub data sync ${syncOn() ? '<span class="chip get">ON</span>' : '<span class="chip ok">OFF</span>'}</h3>
      <p class="note" style="margin-top:0">Teeno partners ke phone me same data dikhe uske liye. Data ek <b>private</b> GitHub repo ki <code>data.json</code> file me save hota hai. Steps README me hai.</p>
      <form data-form="sync">
        <div class="grid2">
          <label>GitHub username<input name="owner" value="${esc(SYNC.owner)}" placeholder="yourname" autocapitalize="off"></label>
          <label>Data repo (private)<input name="repo" value="${esc(SYNC.repo)}" placeholder="cowork-data" autocapitalize="off"></label>
          <label>Branch<input name="branch" value="${esc(SYNC.branch)}"></label>
          <label>File<input name="path" value="${esc(SYNC.path)}"></label>
        </div>
        <label>Access token<input name="token" type="password" value="${esc(SYNC.token)}" placeholder="github_pat_…" autocomplete="off"></label>
        <div class="hint">Token sirf is phone/browser me save hota hai, code me nahi.</div>
        <div class="row"><button class="btn primary grow">Save & Sync</button>${syncOn() ? '<button type="button" class="btn danger" data-act="sync-off">Turn off</button>' : ''}</div>
      </form>
    </section>

    <section class="card">
      <h3>Backup / Export</h3>
      <div class="btnrow">
        <button class="btn" data-act="csv-all">${ic('download','sm')} All entries CSV</button>
        <button class="btn" data-act="csv-cw">${ic('download','sm')} Coworkers CSV</button>
        <button class="btn" data-act="json-export">${ic('download','sm')} Full backup (JSON)</button>
        <label class="btn" style="margin:0;color:var(--ink)">${ic('upload','sm')} Restore JSON<input type="file" accept=".json,application/json" id="importFile" hidden></label>
      </div>
      <div class="note">CSV Excel / Google Sheets me khul jata hai. Restore karne par data merge hota hai (kuch delete nahi hota).</div>
    </section>

    <section class="card">
      <h3>Change password</h3>
      <form data-form="hash">
        <div class="grid2">
          <label>New User ID<input name="u" value="${esc(CFG.username)}" autocapitalize="off"></label>
          <label>New password<input name="p" type="password" required minlength="6"></label>
        </div>
        <button class="btn block">Generate</button>
      </form>
      <div id="hashOut"></div>
    </section>

    <button class="btn danger block" data-act="logout" style="margin-bottom:20px">${ic('logout','sm')} Logout</button>`;
  }

  // ---------- modal / forms ----------
  let modalDirty = false, downOnBackdrop = false;
  function openModal(html) {
    $('#sheet').innerHTML = html;
    $('#modal').classList.remove('hidden');
    document.body.classList.add('noscroll');
    modalDirty = false;
  }
  function closeModal() { $('#modal').classList.add('hidden'); $('#sheet').innerHTML = ''; document.body.classList.remove('noscroll'); modalDirty = false; }
  function tryClose() { if (!modalDirty || confirm('Ye entry abhi save nahi hui. Band karna hai?')) closeModal(); }
  // Backdrop closes the popup only if the press both STARTED and ENDED on it.
  // (Selecting text in an input and releasing the finger/mouse outside no longer closes it.)
  $('#modal').addEventListener('pointerdown', e => { downOnBackdrop = e.target.id === 'modal'; });
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && downOnBackdrop) tryClose(); downOnBackdrop = false; });
  $('#sheet').addEventListener('input', () => { modalDirty = true; });
  $('#sheet').addEventListener('change', () => { modalDirty = true; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').classList.contains('hidden')) tryClose(); });

  const seg = (name, opts, val) => `<div class="seg" role="radiogroup">${opts.map(([v, l]) => `<label><input type="radio" name="${name}" value="${esc(v)}" ${v === val ? 'checked' : ''}>${esc(l)}</label>`).join('')}</div>`;
  const partnerOpts = () => partners().map(p => [p.id, p.name]);
  const MODES = [['Cash', 'Cash'], ['UPI', 'UPI'], ['Bank', 'Bank']];
  const defDate = () => state.month === curMonth() ? ymd() : state.month + '-01';
  const yday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return ymd(d); };
  const finePointer = () => window.matchMedia('(pointer:fine)').matches;

  function txnForm(type, t, pre) {
    const editing = !!t;
    t = t || Object.assign({ id: '', type, date: defDate(), amount: '', partnerId: lastPartner(), toPartnerId: '', mode: 'Cash', note: '', coworkerId: null, forMonth: state.month, category: '', source: '' }, pre || {});
    const color = type;
    const title = { in: 'Money In', out: 'Money Out', transfer: 'Partner Transfer' }[type];

    const head = (!editing && type !== 'transfer')
      ? `<div class="typetabs" role="tablist">
           <button type="button" role="tab" class="in ${type === 'in' ? 'on' : ''}" data-act="switch-type" data-t="in" aria-selected="${type === 'in'}">${ic('in', 'sm')} Money In</button>
           <button type="button" role="tab" class="out ${type === 'out' ? 'on' : ''}" data-act="switch-type" data-t="out" aria-selected="${type === 'out'}">${ic('out', 'sm')} Money Out</button>
         </div>`
      : `<h2 class="tag"><span class="ico ${type}">${ic(type, 'sm')}</span>${editing ? 'Edit ' : ''}${title}</h2>`;

    const amountBox = `
      <div class="amt-hero ${color}">
        <label for="f_amt">${type === 'in' ? 'Kitna aaya?' : type === 'out' ? 'Kitna kharcha hua?' : 'Kitna diya?'}</label>
        <div class="amt-box"><span aria-hidden="true">₹</span><input id="f_amt" name="amount" type="text" inputmode="decimal" autocomplete="off" placeholder="0" value="${t.amount ? esc(t.amount) : ''}" aria-describedby="f_amtw"></div>
        <div class="amt-words" id="f_amtw"></div>
        <div class="amt-info" id="f_info"></div>
        <div class="quick" id="f_quick"></div>
      </div>`;

    let who = '', what = '';
    if (type === 'in') {
      const cws = live(DB.coworkers).filter(c => !isLeft(c) || c.id === t.coworkerId).sort((a, b) => a.name.localeCompare(b.name));
      const otherChecked = editing ? !t.coworkerId : t.coworkerId === '';
      what = `
        <div class="field"><span class="lbl">Kisse aaya?</span>
          ${cws.length > 6 ? `<input class="pick-search" id="f_cwq" type="search" placeholder="Coworker search karo…" aria-label="Search coworker" autocomplete="off">` : ''}
          <div class="pick" id="f_cwlist">
            ${cws.map(c => `<label class="pick-item" data-name="${esc(c.name.toLowerCase())}">
                <input type="radio" name="coworkerId" value="${c.id}" ${c.id === t.coworkerId ? 'checked' : ''}>
                <span class="pi-name">${esc(c.name)}</span><span class="pi-sub" data-pend="${c.id}"></span></label>`).join('')}
            <label class="pick-item other" data-name="other">
              <input type="radio" name="coworkerId" value="" ${otherChecked ? 'checked' : ''}>
              <span class="pi-name">Other income</span><span class="pi-sub">Day pass, meeting room…</span></label>
          </div>
        </div>
        <div id="f_cwbox" class="period hidden">
          <div class="field"><span class="lbl">Rent kis period ka?</span>${seg('ptype', [['month', 'Pura mahina'], ['dates', 'Dates chuno']], t.periodFrom ? 'dates' : 'month')}</div>
          <div id="f_pmonth" class="grid2"><label>Kaun sa mahina?<input type="month" name="forMonth" id="f_fm" value="${esc(t.forMonth || state.month)}"></label></div>
          <div id="f_pdates" class="hidden">
            <div class="grid2">
              <label>Kab se<input type="date" name="periodFrom" id="f_pf" value="${esc(t.periodFrom || '')}"></label>
              <label>Kab tak<input type="date" name="periodTo" id="f_pt" value="${esc(t.periodTo || '')}"></label>
            </div>
            <div class="quick to-quick" id="f_pquick"></div>
          </div>
        </div>
        <div id="f_srcbox" class="hidden"><label>Income kis cheez ki?<input name="source" value="${esc(t.source)}" placeholder="e.g. Meeting room, Day pass"></label></div>`;
      who = `<div class="field"><span class="lbl">Paisa kisne liya?</span>${seg('partnerId', partnerOpts(), t.partnerId)}</div>`;
    } else if (type === 'out') {
      const cats = DB.settings.categories.slice(); if (t.category && !cats.includes(t.category)) cats.push(t.category);
      what = `
        <div class="field"><span class="lbl">Kis cheez ka kharcha?</span>
          <div class="chipgrid" role="radiogroup">${cats.map(c => `<label><input type="radio" name="category" value="${esc(c)}" ${c === t.category ? 'checked' : ''}>${esc(c)}</label>`).join('')}</div>
        </div>`;
      who = `<div class="field"><span class="lbl">Kisne pay kiya?</span>${seg('partnerId', partnerOpts(), t.partnerId)}</div>`;
    } else {
      who = `
        <div class="field"><span class="lbl">Kisne diya?</span>${seg('partnerId', partnerOpts(), t.partnerId)}</div>
        <div class="field"><span class="lbl">Kisko diya?</span>${seg('toPartnerId', partnerOpts(), t.toPartnerId)}</div>`;
    }

    // Money In: pick coworker first, then amount fills itself. Money Out: amount first.
    const body = type === 'in' ? what + amountBox + who : amountBox + what + who;

    openModal(`
      <div class="head">${head}<button type="button" class="x" data-act="close" aria-label="Close">${ic('x')}</button></div>
      <form data-form="txn" data-type="${type}" data-id="${esc(t.id)}" novalidate>
        ${body}
        <div class="field"><span class="lbl">Kaise mila / diya?</span>${seg('mode', MODES, t.mode || 'Cash')}</div>
        <div class="field"><span class="lbl">Date</span>
          <div class="date-row">
            <button type="button" data-date="${ymd()}">Aaj</button>
            <button type="button" data-date="${yday()}">Kal</button>
            <input type="date" name="date" id="f_date" value="${esc(t.date)}" aria-label="Date">
          </div>
        </div>
        <label>Note <span class="opt">(optional)</span><input name="note" value="${esc(t.note)}" placeholder="${type === 'out' ? 'e.g. Dec light bill' : type === 'in' ? 'e.g. advance, late fee' : ''}"></label>
        <div class="foot">
          <p class="err" id="f_err" role="alert"></p>
          ${editing ? `<button type="button" class="btn danger" data-act="del-txn" data-id="${t.id}">Delete</button>` : ''}
          <button class="btn save ${color}" id="f_save">${editing ? 'Update' : 'Save'}</button>
        </div>
      </form>`);

    const form = $('#sheet form'), amt = $('#f_amt'), words = $('#f_amtw'), info = $('#f_info'), quick = $('#f_quick'), save = $('#f_save'), dateIn = $('#f_date');
    let autoAmt = !editing && !t.amount;

    const showAmount = () => {
      const v = num(amt.value);
      words.textContent = v ? `${inr(v)} · ${inWords(v)}` : '';
      save.textContent = (editing ? 'Update' : 'Save') + (v ? ' ' + inr(v) : '');
    };
    const setQuick = list => { quick.innerHTML = list.map(([label, v]) => `<button type="button" data-q="${v}">${esc(label)}</button>`).join(''); };
    const syncDateChips = () => $$('.date-row [data-date]', form).forEach(b => b.classList.toggle('on', b.dataset.date === dateIn.value));

    amt.addEventListener('input', () => { autoAmt = false; $('#f_err').textContent = ''; showAmount(); });
    quick.addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (!b) return; amt.value = String(r2(Number(b.dataset.q))); autoAmt = false; modalDirty = true; showAmount(); });
    form.addEventListener('click', e => { const b = e.target.closest('[data-date]'); if (!b) return; dateIn.value = b.dataset.date; modalDirty = true; syncDateChips(); });
    dateIn.addEventListener('change', syncDateChips);

    if (type === 'in') {
      const fm = $('#f_fm'), pf = $('#f_pf'), pt = $('#f_pt'), pquick = $('#f_pquick');
      let autoPeriod = !t.periodFrom;   // fill From/To ourselves until the user touches them
      const picked = () => { const r = $('input[name=coworkerId]:checked', form); return r ? r.value : null; };
      const ptype = () => ($('input[name=ptype]:checked', form) || {}).value || 'month';
      const pendingIn = (c, month) => { const p = Math.round(dueFor(c, month) - paidFor(c.id, month, t.id)); return p < 1 ? 0 : p; };

      // sensible default range: continue after the last paid range, else from joining date (or 1st of month) to month end
      const defaultRange = c => {
        const mStart = (fm.value || state.month) + '-01';
        const last = lastPaidDay(c.id, t.id);
        let from = last || (c.startDate && c.startDate > mStart ? c.startDate : mStart);  // next range continues from the last 'Kab tak'
        return [from, lastDay(from.slice(0, 7))];
      };

      const refresh = () => {
        const id = picked(), c = id ? cwById(id) : null, mode = ptype();
        $('#f_cwbox').classList.toggle('hidden', !c);
        $('#f_srcbox').classList.toggle('hidden', id !== '');
        $('#f_pmonth').classList.toggle('hidden', mode !== 'month');
        $('#f_pdates').classList.toggle('hidden', mode !== 'dates');

        if (c && mode === 'dates' && (autoPeriod || !pf.value)) { const [a, b] = defaultRange(c); pf.value = a; pt.value = b; }
        const month = mode === 'dates' && pf.value ? pf.value.slice(0, 7) : (fm.value || state.month);

        // pending badge on every coworker tile (for the month being paid)
        $$('[data-pend]', form).forEach(el => {
          const cw = cwById(el.dataset.pend);
          if (!activeDays(cw, month)) { el.textContent = `${monthLabel(month)} me nahi`; el.className = 'pi-sub'; return; }
          const pend = pendingIn(cw, month);
          el.textContent = pend > 0 ? `Pending ${inr(pend)}` : 'Paid ✓';
          el.className = 'pi-sub ' + (pend > 0 ? 'due' : 'paid');
        });

        if (!c) { info.textContent = ''; setQuick([]); pquick.innerHTML = ''; return; }
        const rate = `${num(c.seats)} seat × ${inr(num(c.price))}/mahina`;

        if (mode === 'dates') {
          const a = pf.value, b = pt.value;
          if (a) pquick.innerHTML = [[`Mahine ke end tak (${fmtDate(lastDay(a.slice(0, 7)))})`, lastDay(a.slice(0, 7))], [`1 mahina (${fmtDate(addMonthSame(a))} tak)`, addMonthSame(a)]]
            .filter((x, i, arr) => arr.findIndex(y => y[1] === x[1]) === i)
            .map(([l, v]) => `<button type="button" data-to="${v}" class="${v === b ? 'on' : ''}">${esc(l)}</button>`).join('');
          if (!a || !b) { info.textContent = 'Kab se aur kab tak, dono date chuno'; setQuick([]); return; }
          if (b < a) { info.innerHTML = '<span class="c-out">"Kab tak" date "Kab se" ke baad honi chahiye</span>'; setQuick([]); return; }
          const rent = Math.round(periodRent(c, a, b));
          info.innerHTML = `${esc(fmtRange(a, b))} · <b>${rangeDays(a, b)} din</b> → <b>${inr(rent)}</b> <span class="muted">(${esc(rate)} · 1 din = ${inr(r2(monthlyRent(c) / 30))})</span>`;
          setQuick([[`Is period ka ${inr(rent)}`, rent], ...(rent !== monthlyRent(c) ? [[`Full mahina ${inr(monthlyRent(c))}`, r2(monthlyRent(c))]] : [])]);
          if (autoAmt) { amt.value = rent ? String(rent) : ''; showAmount(); }
          return;
        }

        pquick.innerHTML = '';
        const days = activeDays(c, month), dim = 30, due = Math.round(dueFor(c, month)), paid = Math.round(paidFor(c.id, month, t.id)), pending = pendingIn(c, month);
        if (!days) { info.innerHTML = `<span class="c-out">${esc(c.name)} ${esc(monthLabel(month))} me active nahi tha (joining / leaving date dekho)</span>`; setQuick([]); return; }
        const partial = days < dim ? ` <span class="muted">· ${days}/${dim} din (${c.startDate && c.startDate.startsWith(month) ? fmtDate(c.startDate) + ' ko join' : 'leaving date tak'})</span>` : '';
        info.innerHTML = `${esc(monthLabel(month))}: <b>${inr(due)}</b> rent${partial} <span class="muted">(${esc(rate)})</span>${paid ? ` · ${inr(paid)} pehle aa chuka` : ''}`;
        const q = []; if (pending > 0) q.push([`Pending ${inr(pending)}`, pending]); if (due && due !== pending) q.push([`Is mahine ka ${inr(due)}`, due]);
        setQuick(q);
        if (autoAmt) { amt.value = pending ? String(pending) : ''; showAmount(); }
      };

      pquick.addEventListener('click', e => { const b = e.target.closest('[data-to]'); if (!b) return; pt.value = b.dataset.to; autoPeriod = false; if (!editing) autoAmt = true; modalDirty = true; refresh(); });
      form.addEventListener('change', e => {
        const n = e.target.name;
        if (n === 'periodFrom' || n === 'periodTo') {
          autoPeriod = false;
          if (n === 'periodFrom' && pf.value && (!pt.value || pt.value < pf.value)) pt.value = lastDay(pf.value.slice(0, 7));
        }
        if (n === 'coworkerId' && !t.periodFrom) autoPeriod = true;
        if (['coworkerId', 'forMonth', 'ptype', 'periodFrom', 'periodTo'].includes(n)) { if (!editing) autoAmt = true; refresh(); }
      });
      const q = $('#f_cwq');
      if (q) q.addEventListener('input', () => { const s = q.value.trim().toLowerCase(); $$('.pick-item', form).forEach(el => el.classList.toggle('hidden', !!s && el.dataset.name !== 'other' && !el.dataset.name.includes(s))); });
      refresh();
      const sel = $('input[name=coworkerId]:checked', form); if (sel) sel.closest('.pick-item').scrollIntoView({ block: 'nearest' });
    } else if (type === 'out') {
      // suggest last amount paid for the same expense type (monthly bills repeat)
      const suggest = () => {
        const cat = ($('input[name=category]:checked', form) || {}).value;
        if (!cat) { setQuick([]); return; }
        const last = live(DB.txns).filter(x => x.type === 'out' && x.category === cat && x.id !== t.id).sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0];
        setQuick(last ? [[`Pichhli baar ${inr(num(last.amount))}`, r2(num(last.amount))]] : []);
      };
      form.addEventListener('change', e => { if (e.target.name === 'category') suggest(); });
      suggest();
      if (finePointer()) amt.focus();
    } else if (finePointer()) amt.focus();

    showAmount(); syncDateChips();
  }

  function cwForm(c) {
    const editing = !!c;
    c = c || { id: '', name: '', phone: '', seats: 1, price: '', startDate: ymd(), endDate: '', note: '' };
    openModal(`
      <h2>${editing ? 'Edit' : 'Add'} coworker<button type="button" class="x" data-act="close" aria-label="Close">${ic('x')}</button></h2>
      <form data-form="cw" data-id="${esc(c.id)}">
        <label>Name / Company<input name="name" value="${esc(c.name)}" required></label>
        <label>Phone<input name="phone" type="tel" value="${esc(c.phone)}"></label>
        <div class="grid2">
          <label>Seats<input name="seats" type="text" inputmode="numeric" autocomplete="off" value="${esc(c.seats)}" required></label>
          <label>Price per seat / month (₹)<input name="price" type="text" inputmode="decimal" autocomplete="off" placeholder="e.g. 4,000" value="${c.price ? esc(num(c.price).toLocaleString('en-IN')) : ''}" required></label>
        </div>
        <div class="grid2">
          <label>Joining date<input name="startDate" type="date" value="${esc(c.startDate)}"></label>
          <label>Leaving date<input name="endDate" type="date" value="${esc(c.endDate)}"></label>
        </div>
        <div class="hint">Leaving date sirf tab bharo jab coworker chhod de. Uske baad uska rent pending me nahi aayega.</div>
        <label>Note<input name="note" value="${esc(c.note)}"></label>
        <div class="foot">
          ${editing ? `<button type="button" class="btn danger" data-act="del-cw" data-id="${c.id}">Delete</button>` : ''}
          <button class="btn primary">${editing ? 'Update' : 'Add'}</button>
        </div>
      </form>`);
  }

  // ---------- CSV / JSON ----------
  function toCSV(rows) { return rows.map(r => r.map(v => { v = String(v ?? ''); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\r\n'); }
  function download(name, text, type) {
    const blob = new Blob([text], { type });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function txnsCSV(list) {
    const rows = [['Date', 'Type', 'Amount', 'Partner', 'To Partner', 'Coworker / Source', 'Rent For Month', 'Rent From', 'Rent To', 'Category', 'Mode', 'Note']];
    list.sort((a, b) => a.date.localeCompare(b.date)).forEach(t => rows.push([
      t.date, { in: 'Money In', out: 'Money Out', transfer: 'Transfer' }[t.type], r2(num(t.amount)), pName(t.partnerId),
      t.type === 'transfer' ? pName(t.toPartnerId) : '', t.type === 'in' ? (cwById(t.coworkerId) || {}).name || t.source || '' : '',
      t.type === 'in' ? t.forMonth || '' : '', t.periodFrom || '', t.periodTo || '', t.category || '', t.mode || '', t.note || '']));
    return '﻿' + toCSV(rows);
  }

  // ---------- events ----------
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act], [data-view]');
    if (!el) return;
    if (el.matches('.tabs [data-view]')) { state.view = el.dataset.view; state.filter = 'all'; render(); window.scrollTo(0, 0); return; }
    const act = el.dataset.act, id = el.dataset.id;
    if (act && el.tagName === 'BUTTON' && el.closest('.item') && el.closest('.item') !== el) e.stopPropagation();
    switch (act) {
      case 'go': state.view = el.dataset.view; render(); window.scrollTo(0, 0); break;
      case 'close': closeModal(); break;
      case 'switch-type': {
        if (el.classList.contains('on')) break;
        const fd = Object.fromEntries(new FormData($('#sheet form')).entries());
        const keep = { amount: num(fd.amount) || '', date: fd.date, partnerId: fd.partnerId || lastPartner(), mode: fd.mode || 'Cash', note: fd.note || '' };
        txnForm(el.dataset.t, null, keep);
        modalDirty = !!keep.amount;
        break;
      }
      case 'new-in': txnForm('in'); break;
      case 'new-out': txnForm('out'); break;
      case 'new-transfer': txnForm('transfer'); break;
      case 'collect': txnForm('in', null, { coworkerId: id, forMonth: state.month }); break;
      case 'edit-txn': { const t = DB.txns.find(x => x.id === id); if (t) txnForm(t.type, Object.assign({}, t)); break; }
      case 'del-txn':
      case 'del-txn-quick': {
        const t = DB.txns.find(x => x.id === id); if (!t) break;
        const kind = { in: 'Income', out: 'Kharcha', transfer: 'Transfer' }[t.type];
        if (!confirm(`${kind} delete karna hai?\n\n${txnTitle(t)} · ${inr(num(t.amount))} · ${fmtDate(t.date)}`)) break;
        softDelete('txns', id);
        if (act === 'del-txn') closeModal();
        commit();
        toast(`${kind} delete ho gaya`, () => {
          const x = DB.txns.find(y => y.id === id); if (!x) return;  // look up again: a sync may have replaced DB meanwhile
          x.deleted = false; x.updatedAt = Date.now(); commit('Entry wapas aa gayi ✓');
        });
        break;
      }
      case 'new-cw': cwForm(); break;
      case 'edit-cw': { const c = cwById(id); if (c) cwForm(Object.assign({}, c)); break; }
      case 'del-cw': if (confirm('Coworker delete karna hai? (Purani payments entries rahengi.)\nAgar coworker chhod gaya hai to Delete ki jagah "Leaving date" bharo.')) { softDelete('coworkers', id); closeModal(); commit('Deleted'); } break;
      case 'filter': state.filter = el.dataset.f; render(); break;
      case 'settle': {
        const { from, to, amt } = el.dataset;
        if (!confirm(`${pName(from)} ne ${pName(to)} ko ${inr(num(amt))} de diye?`)) break;
        const date = state.month === curMonth() ? ymd() : lastDay(state.month);
        upsert('txns', { id: uid(), type: 'transfer', date, amount: num(amt), partnerId: from, toPartnerId: to, mode: 'Cash', note: 'Month-end settlement ' + monthLabel(state.month), createdAt: new Date().toISOString() });
        commit('Settlement saved ✓');
        break;
      }
      case 'csv-month': download(`entries-${state.month}.csv`, txnsCSV(monthTxns(state.month)), 'text/csv;charset=utf-8'); break;
      case 'csv-all': download(`entries-all-${ymd()}.csv`, txnsCSV(live(DB.txns)), 'text/csv;charset=utf-8'); break;
      case 'csv-cw': {
        const rows = [['Name', 'Phone', 'Seats', 'Price per seat', 'Monthly', 'Joining', 'Leaving', 'Note']];
        live(DB.coworkers).forEach(c => rows.push([c.name, c.phone, c.seats, c.price, num(c.seats) * num(c.price), c.startDate, c.endDate, c.note]));
        download(`coworkers-${ymd()}.csv`, '﻿' + toCSV(rows), 'text/csv;charset=utf-8'); break;
      }
      case 'json-export': download(`cowork-backup-${ymd()}.json`, JSON.stringify(DB, null, 1), 'application/json'); break;
      case 'sync-off': SYNC.token = ''; localStorage.setItem(LS_SYNC, JSON.stringify(SYNC)); render(); syncNow(); toast('Sync off (data is phone me safe hai)'); break;
      case 'logout': localStorage.removeItem(LS_AUTH); showLogin(); break;
    }
  });

  document.addEventListener('submit', async e => {
    const form = e.target.closest('[data-form]');
    if (!form) return;
    e.preventDefault();
    const f = Object.fromEntries(new FormData(form).entries());
    const kind = form.dataset.form;

    if (kind === 'txn') {
      const type = form.dataset.type, err = $('#f_err');
      const amount = num(f.amount);
      const fail = (msg, sel) => {
        err.textContent = msg;
        const el = sel && $(sel, form);
        if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('shake'); setTimeout(() => el.classList.remove('shake'), 500); if (el.focus && el.tagName === 'INPUT') el.focus({ preventScroll: true }); }
      };
      if (type === 'in' && !('coworkerId' in f)) return fail('Kisse aaya? Coworker ya "Other income" chuno', '#f_cwlist');
      if (type === 'in' && f.coworkerId && f.ptype === 'dates') {
        if (!f.periodFrom || !f.periodTo) return fail('Rent period: "Kab se" aur "Kab tak" dono date chuno', '#f_pdates');
        if (f.periodTo < f.periodFrom) return fail('"Kab tak" date "Kab se" ke baad honi chahiye', '#f_pt');
      }
      if (type === 'out' && !f.category) return fail('Kis cheez ka kharcha? Ek type chuno', '.chipgrid');
      if (amount <= 0) return fail('Amount daalo', '#f_amt');
      if (!f.partnerId) return fail(type === 'in' ? 'Paisa kisne liya? Partner chuno' : type === 'out' ? 'Kisne pay kiya? Partner chuno' : 'Kisne diya? Partner chuno', 'input[name=partnerId]');
      if (type === 'transfer' && (!f.toPartnerId || f.toPartnerId === f.partnerId)) return fail('Kisko diya? Dusra partner chuno', 'input[name=toPartnerId]');
      if (!f.date) return fail('Date chuno', '#f_date');
      const old = form.dataset.id ? DB.txns.find(x => x.id === form.dataset.id) : null;
      const t = {
        id: old ? old.id : uid(), type, date: f.date, amount: r2(amount), partnerId: f.partnerId, mode: f.mode || '', note: (f.note || '').trim(),
        createdAt: old ? old.createdAt : new Date().toISOString()
      };
      if (type === 'in') {
        t.coworkerId = f.coworkerId || '';
        t.source = t.coworkerId ? '' : (f.source || '').trim();
        t.forMonth = '';
        if (t.coworkerId && f.ptype === 'dates') {
          t.periodFrom = f.periodFrom; t.periodTo = f.periodTo; t.forMonth = f.periodFrom.slice(0, 7);
        } else if (t.coworkerId) {
          t.forMonth = f.forMonth || f.date.slice(0, 7);
        }
      }
      if (type === 'out') t.category = f.category;
      if (type === 'transfer') t.toPartnerId = f.toPartnerId;
      if (type !== 'transfer') localStorage.setItem(LS_LASTP, f.partnerId);
      upsert('txns', t); closeModal(); commit(old ? 'Updated ✓' : 'Saved ✓');
      return;
    }
    if (kind === 'cw') {
      const old = form.dataset.id ? cwById(form.dataset.id) : null;
      const c = Object.assign({}, old || { id: uid() }, {
        name: f.name.trim(), phone: (f.phone || '').trim(), seats: num(f.seats), price: num(f.price),
        startDate: f.startDate || '', endDate: f.endDate || '', note: (f.note || '').trim()
      });
      delete c.deleted;
      upsert('coworkers', c); closeModal(); commit(old ? 'Updated ✓' : 'Coworker added ✓');
      return;
    }
    if (kind === 'settings') {
      const st = DB.settings;
      st.businessName = (f.businessName || '').trim() || 'My Co-Working';
      st.partners = st.partners.map((p, i) => ({ id: p.id, name: (f['pname_' + i] || p.name).trim(), share: num(f['pshare_' + i]) }));
      st.categories = (f.categories || '').split('\n').map(s => s.trim()).filter(Boolean);
      if (!st.categories.length) st.categories = DEFAULT_CATS.slice();
      st.updatedAt = Date.now();
      commit('Settings saved ✓');
      return;
    }
    if (kind === 'sync') {
      SYNC = { owner: f.owner.trim(), repo: f.repo.trim(), branch: f.branch.trim() || 'main', path: f.path.trim() || 'data.json', token: f.token.trim() };
      localStorage.setItem(LS_SYNC, JSON.stringify(SYNC));
      render(); syncNow(true);
      return;
    }
    if (kind === 'hash') {
      const h = await sha256(f.p);
      $('#hashOut').innerHTML = `<div class="hashbox">
        <div class="note" style="margin-top:0">GitHub par <b>config.js</b> file kholo aur ye 2 lines replace karke commit karo:</div>
        <div class="mono" style="margin-top:6px">username: "${esc(f.u.trim())}",<br>passwordHash: "${h}"</div></div>`;
      return;
    }
  });

  document.addEventListener('change', async e => {
    if (e.target.id === 'month') { state.month = e.target.value || curMonth(); render(); }
    if (e.target.id === 'importFile') {
      const file = e.target.files[0]; if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        if (!data || !data.settings || !Array.isArray(data.txns)) throw new Error('bad');
        if (!confirm(`Backup me ${data.txns.length} entries aur ${(data.coworkers || []).length} coworkers hai. Merge kare?`)) return;
        DB = mergeData(DB, data); commit('Restore ho gaya ✓');
      } catch (err) { alert('Ye valid backup file nahi hai.'); }
      e.target.value = '';
    }
  });

  // ---------- start ----------
  if (isAuthed()) showApp(); else showLogin();
})();
