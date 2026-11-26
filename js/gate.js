/* gate.js - the entry screen: the student writes his name, picks his grade and section, and is taken straight to his own grade.
   The roster shipped with the platform (data/roster.js) holds NO readable name and NO student number: only a pseudonymous id and
   salted hashes of the ways a boy writes his own name. The dashboard keeps the real names (see _tools/roster.py). */
(function(){
const W = window.W, E = W.esc;
const DROP = ['بن', 'ابن', 'بنت', 'bin', 'ibn', 'bint'];

/* ---------- SHA-256 (pure JS: crypto.subtle is missing on plain-http and some phones) ---------- */
const K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
function sha256(str){
  const b = unescape(encodeURIComponent(str)), l = b.length; const w = [];
  for (let i = 0; i < l; i++) w[i >> 2] |= b.charCodeAt(i) << (24 - (i % 4) * 8);
  w[l >> 2] |= 0x80 << (24 - (l % 4) * 8); w[(((l + 8) >> 6) << 4) + 15] = l * 8;
  let H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const rr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < w.length; o += 16){
    const s = new Array(64); for (let i = 0; i < 16; i++) s[i] = w[o + i] | 0;
    for (let i = 16; i < 64; i++){ const a = s[i-15], c = s[i-2]; s[i] = (s[i-16] + (rr(a,7) ^ rr(a,18) ^ (a >>> 3)) + s[i-7] + (rr(c,17) ^ rr(c,19) ^ (c >>> 10))) | 0; }
    let [a,bb,c,d,e,f,g,h] = H;
    for (let i = 0; i < 64; i++){
      const t1 = (h + (rr(e,6) ^ rr(e,11) ^ rr(e,25)) + ((e & f) ^ (~e & g)) + K[i] + s[i]) | 0;
      const t2 = ((rr(a,2) ^ rr(a,13) ^ rr(a,22)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
    }
    H = [(H[0]+a)|0,(H[1]+bb)|0,(H[2]+c)|0,(H[3]+d)|0,(H[4]+e)|0,(H[5]+f)|0,(H[6]+g)|0,(H[7]+h)|0];
  }
  return H.map(x => ('00000000' + (x >>> 0).toString(16)).slice(-8)).join('');
}
const hh = s => sha256(window.ROSTER.salt + s).slice(0, 12);

/* ---------- names: the same rules as roster.py ---------- */
function normName(s){
  s = String(s || '').normalize('NFKC').replace(/[ً-ٰٟـ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').toLowerCase();
  return s.replace(/[^a-z0-9ء-ي ]/g, ' ');
}
const tokens = s => normName(s).split(/\s+/).filter(t => t && !DROP.includes(t));
function keysOf(t){
  const k = new Set(), n = t.length;
  if (n >= 2){ k.add(t[0] + ' ' + t[n-1]); k.add(t[0] + ' ' + t[1]); }
  if (n >= 3){ k.add(t.slice(0, 3).join(' ')); k.add(t[0] + ' ' + t[1] + ' ' + t[n-1]); }
  if (n >= 4) k.add(t.slice(0, 4).join(' '));
  k.add(t.join(' '));
  return k;
}
/* ---------- finding the student (rebuilt 25 Nov 2026 from the failed logins in the dashboard) ----------
   Exact first. A correction (one wrong letter, or the right name in another section) is only ever OFFERED and the student confirms it.
   The roster still holds no readable name: every guess is tested by hashing it. */
const AL = 'ابتثجحخدذرزسشصضطظعغفقكلمنهويء', LA = 'abcdefghijklmnopqrstuvwxyz';
/* writings that are the SAME name: a doubled alef (عبداالله), «عبد الله» / «عبدالله» */
function spellings(U){
  const out = [U], add = t => { if (!out.some(x => x.join(' ') === t.join(' '))) out.push(t); };
  const one = U.map(t => t.replace(/ا{2,}/g, 'ا')); add(one);
  const joined = []; for (let i = 0; i < one.length; i++){ if (one[i] === 'عبد' && one[i + 1]){ joined.push('عبد' + one[i + 1]); i++; } else joined.push(one[i]); } add(joined);
  const split = []; joined.forEach(t => { if (/^عبدال./.test(t)) split.push('عبد', t.slice(3)); else split.push(t); }); add(split);
  return out;
}
let IX = null, IXR = null;
function index(){
  const R = window.ROSTER; if (IXR === R) return IX;
  IXR = R; IX = new Map();
  Object.keys(R.idx || {}).forEach(code => R.idx[code].forEach(([pid, ks]) => ks.forEach(x => { let L = IX.get(x); if (!L) IX.set(x, L = []); L.push([pid, code]); })));
  return IX;
}
const keySet = lists => { const s = new Set(); lists.forEach(t => keysOf(t).forEach(k => s.add(k))); return s; };
/* every student one of these writings points to: the longest name key that matched, and the writing that produced it */
function lookup(lists, minN, skip){
  const ix = index(), seen = new Set(skip || []), found = new Map();
  lists.forEach(t => keysOf(t).forEach(k => { if (seen.has(k)) return; seen.add(k); const n = k.split(' ').length; if (n < minN) return;
    (ix.get(hh('k:' + k)) || []).forEach(([pid, code]) => { const o = found.get(pid); if (!o || n > o.n) found.set(pid, {pid, code, n, t}); }); }));
  return [...found.values()];
}
const top = L => { const m = L.reduce((a, x) => Math.max(a, x.n), 0); return L.filter(x => x.n === m); };
/* one letter wrong, missing, extra or swapped, in ONE of the names */
function oneLetterOff(lists){
  const out = [];
  lists.slice(0, 2).forEach(U => U.forEach((w, i) => {
    if (w.length < 3) return;
    const A = /[a-z]/.test(w) ? LA : AL, v = new Set();
    for (let p = 0; p <= w.length; p++){
      const a = w.slice(0, p), b = w.slice(p);
      if (b){ v.add(a + b.slice(1)); for (const c of A) v.add(a + c + b.slice(1)); if (b.length > 1) v.add(a + b[1] + b[0] + b.slice(2)); }
      for (const c of A) v.add(a + c + b);
    }
    v.delete(w); v.forEach(x => { if (x.length > 1){ const t = U.slice(); t[i] = x; out.push(t); } });
  }));
  return out;
}
/* his own words, with only the corrected name replaced */
function rewrite(typed, U, t){
  if (t.length !== U.length) return t.join(' ');
  const out = String(typed).trim().split(/\s+/);
  U.forEach((u, i) => { if (u !== t[i]){ const j = out.findIndex(w => tokens(w).join('') === u); if (j >= 0) out[j] = t[i]; } });
  return out.join(' ');
}
/* -> {status:'ok', pid} | {status:'suggest', why:'spelling'|'section'|'both', pid, code, typed, alt} | {status:'ambiguous'|'miss'|'short'} */
W.findStudent = function(code, typed){
  const U = tokens(typed); if (U.length < 3) return {status: 'short'};
  const S = spellings(U), exact = lookup(S, 2);
  let mine = top(exact.filter(x => x.code === code));
  if (mine.length > 1){ const own = top(lookup([U], 2).filter(x => x.code === code)); if (own.length === 1 && mine.some(x => x.pid === own[0].pid)) mine = own; }      /* a tie made only by another spelling goes to the name as HE wrote it */
  const ok = x => ({status: 'ok', pid: x.pid, code: x.code}), here = mine.length === 1 ? mine[0] : null, strong = mine.some(x => x.n >= 3);
  if (here && here.n >= 3) return ok(here);
  const offer = (x, why) => ({status: 'suggest', why, pid: x.pid, code: x.code, typed: why === 'section' ? typed : rewrite(typed, U, x.t), alt: here ? ok(here) : null});
  const far = top(exact.filter(x => x.code !== code && x.n >= 3));
  if (!strong && far.length === 1) return offer(far[0], 'section');
  const fixed = lookup(oneLetterOff(S), 3, keySet(S)), near = top(fixed.filter(x => x.code === code));
  if (near.length === 1) return here && here.pid === near[0].pid ? ok(here) : offer(near[0], 'spelling');
  if (here) return ok(here);
  const wide = top(fixed.filter(x => x.code !== code));
  if (!mine.length && !far.length && wide.length === 1) return offer(wide[0], 'both');
  return {status: mine.length > 1 ? 'ambiguous' : 'miss'};
};
/* the answer without any correction */
W.resolveStudent = function(code, typed){
  const r = W.findStudent(code, typed), x = r.status === 'suggest' ? r.alt || {status: 'miss'} : r;
  return x.status === 'ok' ? {status: 'ok', pid: x.pid} : {status: x.status};
};
/* does this look like a student's own name, anywhere in the school? Used only to stop a student entering as teacher / visitor by mistake.
   Two names are enough here (most students who ended up as «visitor» had typed two). The QR page ships no name hashes: always false there. */
const hasIdx = () => !!(window.ROSTER && window.ROSTER.idx && Object.keys(window.ROSTER.idx).length);
W.looksStudent = function(typed){
  if (!hasIdx()) return false;
  const U = tokens(typed), n = U.length; if (n < 2) return false;
  const S = spellings(U);
  if (lookup(S, n === 2 ? 2 : 3).length) return true;
  return n >= 3 && lookup(oneLetterOff(S), 3, keySet(S)).length > 0;
};
W.sha256 = sha256; W.normName = normName;

/* ---------- the screen ---------- */
const GN = {9: 'التاسع', 10: 'العاشر', 11: 'الحادي عشر', 12: 'الثاني عشر'};
const secLabel = c => (c.track === 'advanced' ? 'المتقدم ' : 'العام ') + c.code.replace(/^\d+[AG]/, '');
W.me = () => W.store.get('me', null);
W.needGate = () => !!window.ROSTER && !W.me() && !W.store.get('gateSkip', false);
W.logout = () => { W.store.set('me', null); W.store.set('role', null); W.store.set('gateSkip', false); W.store.set('aud', null); };
/* every class has its own site. A student who signs in on another class's site is carried to his own by the QR page (it holds the links). */
const siteNow = () => (location.pathname.match(/^\/(g\d+-(?:general|advanced))\//) || [])[1] || '';
const siteOf = c => 'g' + c.grade + '-' + c.track;
function handoff(name, cls, how){
  if (!siteNow() || siteNow() === siteOf(cls)) return false;
  try { localStorage.setItem('rev1.launch', JSON.stringify({name, code: cls.code, how: how || null, t: Date.now()})); } catch (e) { return false; }
  location.href = '/start/?go'; return true;
}
const CARRY = ['prog', 'wrong', 'fav', 'xp', 'streak'];      /* practice done as «visitor» follows the student when he registers from that visit */
const enter = (me, cls, how) => {
  if (me.pid && handoff(me.full, cls, how)) return;
  let carry = [];
  try { if (me.pid && sessionStorage.getItem('rev1.claim')){ carry = CARRY.map(k => [k, W.store.get(k, null)]); sessionStorage.removeItem('rev1.claim'); } } catch (e) {}
  W.store.set('role', null); W.store.set('me', me); W.store.set('aud', cls.grade + '-' + cls.track);
  carry.forEach(([k, v]) => { if (v !== null && W.store.get(k, null) === null) W.store.set(k, v); });
  try { W.relay && W.relay.acc('login', {how: how || (me.pid ? 'ok' : 'guest')}); W.relay && W.relay.flush(); } catch (e) {} document.getElementById('gate')?.remove(); location.hash = '#/'; W.route(); W.updateChip && W.updateChip(); W.announce && W.announce();
};
/* teachers and visitors (14 Nov 2026, his word: teachers kept failing to log in because they went through the student steps) */
const enterAs = (role, nm) => { try { W.relay && W.relay.acc('login', {how: role, nm: nm || ''}); W.relay && W.relay.flush(); } catch (e) {} W.store.set('gateSkip', true); W.store.set('role', role); W.store.set('roleName', nm || ''); document.getElementById('gate')?.remove(); location.hash = '#/'; W.route(); W.updateChip && W.updateChip(); W.announce && W.announce(); };
/* a name typed a moment ago on the QR page belongs to the person holding the device NOW: a session left on it (a brother, or «visitor») must not swallow it */
try { if (window.LAUNCH) throw 0; const L = JSON.parse(localStorage.getItem('rev1.launch') || 'null'), c = L && (window.ROSTER.classes || []).find(x => x.code === L.code);
  if (c && (L.name || L.role) && Date.now() - L.t < 20 * 60 * 1000 && siteNow() === siteOf(c) && (W.me() || W.store.get('gateSkip', false))){ W.store.set('me', null); W.store.set('role', null); W.store.set('gateSkip', false); } } catch (e) {}
/* from «visitor» / «guest» to a signed-in student */
W.register = function(name){
  try { sessionStorage.setItem('rev1.claim', '1'); } catch (e) {}
  W._pre = name || ''; document.querySelector('.modal')?.remove(); document.getElementById('ann')?.remove();
  W.store.set('me', null); W.store.set('role', null); W.store.set('gateSkip', false); location.hash = '#/'; W.route(); W.updateChip && W.updateChip();
};


/* the ornament behind the school: a 16-point star rosette with rings (drawn, not an image) */
function rosette(){
  const c = 400, pts = (n, R, r, rot) => Array.from({length: n * 2}, (_, k) => { const a = rot + Math.PI * k / n, rad = k % 2 ? r : R; return (c + rad * Math.sin(a)).toFixed(1) + ',' + (c - rad * Math.cos(a)).toFixed(1); }).join(' ');
  return `<svg class="gate-rose" viewBox="0 0 800 800" aria-hidden="true"><g fill="none" stroke="#c8a45d">
    <circle cx="400" cy="400" r="392" stroke-opacity=".16"/><circle cx="400" cy="400" r="372" stroke-opacity=".07"/>
    <polygon points="${pts(16, 380, 300, 0)}" stroke-opacity=".20"/><polygon points="${pts(16, 300, 236, Math.PI / 16)}" stroke-opacity=".16"/>
    <polygon points="${pts(8, 236, 170, 0)}" stroke-opacity=".18"/><polygon points="${pts(8, 170, 120, Math.PI / 8)}" stroke-opacity=".14"/>
    <circle cx="400" cy="400" r="300" stroke-opacity=".08" stroke-dasharray="2 7"/><circle cx="400" cy="400" r="86" stroke-opacity=".16"/>
  </g></svg>`;
}
const corner = pos => `<svg class="gate-corner ${pos}" viewBox="0 0 60 60" aria-hidden="true"><g fill="none" stroke="#c8a45d" stroke-width="1.2"><path d="M4 56V18Q4 4 18 4H56"/><path d="M12 56V24Q12 12 24 12H56" stroke-opacity=".5"/><path d="M4 4l9 9" stroke-opacity=".7"/></g><rect x="14" y="14" width="7" height="7" fill="#c8a45d" transform="rotate(45 17.5 17.5)"/></svg>`;

W.gate = function(){
  if (document.getElementById('gate')) return;
  const R = window.ROSTER; let step = 1, grade = null, cls = null, roleSel = null;
  /* the one-QR launcher (khalidiya-edu.github.io/start) already asked for name, grade and section and left them in localStorage ('rev1.launch', same origin):
     enter straight away when the name is recognised. A name that is not accepted at once is NOT thrown back to an empty first step (25 Nov 2026):
     the screen opens where the problem is, says it, and records it. */
  let pre = null, preCls = null, preRole = null;
  try { const L = JSON.parse(localStorage.getItem('rev1.launch') || 'null'); localStorage.removeItem('rev1.launch');
    if (L && (L.name || L.role) && L.code && Date.now() - L.t < 20 * 60 * 1000){ const c = R.classes.find(x => x.code === L.code), nm = String(L.name || '').trim().replace(/\s+/g, ' ');
      if (c && (L.role === 'teacher' || L.role === 'visitor')){ W.store.set('aud', c.grade + '-' + c.track); if (!W.looksStudent(nm)){ enterAs(L.role, nm); return; } pre = nm; preCls = c; preRole = L.role; }
      else if (c){ const r = W.findStudent(c.code, nm);
        if (r.status === 'ok'){ enter({pid: r.pid, cls: c.code, name: nm.split(' ')[0], full: nm, at: Date.now()}, c, L.how || 'launcher'); return; }
        pre = nm; preCls = c; } } } catch (e) {}
  if (!pre && W._pre) pre = W._pre; W._pre = '';
  const el = document.createElement('div'); el.id = 'gate'; el.className = 'gate'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'تسجيل الدخول إلى المنصة');
  const STEPS = ['الاسم', 'الصف', 'الشعبة'];
  el.innerHTML = `<div class="gate-bg" aria-hidden="true"><i class="gb-orb o1"></i><i class="gb-orb o2"></i><i class="gb-orb o3"></i><i class="gb-orb o4"></i><div class="gb-geo"><i></i></div><div class="gb-dust" id="g-dust"></div><i class="gb-grain"></i></div>
  <div class="gate-wrap" id="g-wrap">
    <div class="gate-top"><img class="gt-moe" src="assets/brand/moe_full.webp" alt="وزارة التربية والتعليم — الإمارات العربية المتحدة"><img class="gt-charter" src="assets/brand/charterLight.png" alt="الميثاق الوطني للتعليم"></div>
    <header class="gate-school">
      <div class="gb-emblem" aria-hidden="true"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="30"/><circle cx="32" cy="32" r="25" class="th"/><path d="M12 25l20-9 20 9-20 9z"/><path d="M19 29v10c0 3 6 6 13 6s13-3 13-6V29"/><path d="M52 25v12"/></svg></div>
      <h2 class="gb-school">مدرسة الخالدية الحلقة الثالثة بنين</h2>
      <div class="gb-orn"><i></i><b></b><i></i></div>
      <div class="gb-region">المنطقة الشرقية<span dir="ltr">Al Khalidiya Cycle 3 Boys School</span></div>
    </header>
    <section class="gate-card" aria-label="تسجيل الدخول">
      <ol class="gw-steps" aria-hidden="true">${STEPS.map((t, k) => `<li data-s="${k + 1}"><i>${k + 1}</i><span>${t}</span></li>`).join('<li class="sep"></li>')}</ol>
      <div class="gw-body">
        <div class="gp" data-s="1">
          <h1>ما اسمك الكامل؟</h1><p class="gate-sub">اكتب اسمك كاملًا كما في سجلّ المدرسة.</p>
          <input id="g-name" class="gate-in" type="text" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="الاسم الكامل" aria-label="الاسم الكامل">
          <p class="gate-hint2" id="g-nh"></p>
          <div class="gate-role" id="g-role" hidden><p class="gr-t" id="g-role-t"></p><div class="gr-btns"><button type="button" class="gr-b gr-teacher" data-role="teacher"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9l9-4 9 4-9 4z"/><path d="M7 11v4c0 1.5 2.2 3 5 3s5-1.5 5-3v-4"/></svg>دخول كمعلّم</button><button type="button" class="gr-b gr-visitor" data-role="visitor"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>دخول كزائر</button></div><p class="gr-s" id="g-role-s"></p></div>
        </div>
        <div class="gp" data-s="2" hidden>
          <h1>في أي صفٍّ أنت؟</h1><p class="gate-sub" id="g-hi"></p>
          <div class="gate-grades" id="g-grades">${[9, 10, 11, 12].map(g => `<button type="button" class="gate-g" data-g="${g}" aria-pressed="false"><b>${g}</b><span>${GN[g]}</span></button>`).join('')}</div>
        </div>
        <div class="gp" data-s="3" hidden>
          <h1>وما شعبتك؟</h1><p class="gate-sub" id="g-hi3"></p>
          <div class="gate-secs" id="g-secs"></div>
          <p class="gate-msg" id="g-msg" role="alert" hidden></p>
        </div>
        <div class="gate-sg" id="g-sg" role="alert" hidden></div>
      </div>
      <div class="gw-actions"><button type="button" class="gate-back" id="g-back" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>رجوع</button>
        <button type="button" class="gate-go" id="g-go" disabled><span id="g-golab">التالي</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button></div>
      <div class="gate-foot"><button type="button" class="gate-link gate-staff" id="g-guest">أنا معلّم أو زائر — ادخل من هنا</button></div>
    </section>
    <img class="gate-slogan" src="assets/brand/sloganLight.png" alt="بالميثاق نبلغ الآفاق">
  </div>`;
  if (pre) el.dataset.resume = '1';      // opened to finish a sign-in already begun: no language step in the way (js/tk.js)
  document.body.appendChild(el);
  /* iOS: when the keyboard opens the browser scrolls the page and the fixed gate slides out of its frame; pin it to the visible area instead */
  (function(){ const vv = window.visualViewport;
    const fit = () => { if (!el.isConnected) return; if (vv){ el.style.height = vv.height + 'px'; el.style.top = vv.offsetTop + 'px'; el.style.bottom = 'auto'; } if (window.scrollY) window.scrollTo(0, 0); };
    if (vv){ vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); } window.addEventListener('scroll', fit, {passive: true});
    el.addEventListener('focusin', e => { setTimeout(() => { fit(); try { e.target.scrollIntoView({block: 'center', behavior: 'smooth'}); } catch (x) {} }, 300); });
    fit(); })();
  { const d = el.querySelector('#g-dust'); for (let k = 0; k < 22; k++){ const i = document.createElement('i'), r = Math.random; i.style.cssText = `left:${(r() * 100).toFixed(1)}%;top:${(45 + r() * 55).toFixed(1)}%;--s:${(2 + r() * 3).toFixed(1)}px;--o:${(.45 + r() * .45).toFixed(2)};--t:${(10 + r() * 9).toFixed(1)}s;--d:-${(r() * 14).toFixed(1)}s;--dx:${((r() - .5) * 90).toFixed(0)}px`; d.appendChild(i); } }
  const $ = s => el.querySelector(s), say = (id, t) => { const m = $(id); m.textContent = t || ''; m.hidden = !t; setTimeout(fit, 0); };
  /* a question to the student («is this you?»): lines of text, then the answers; the first answer is the main one */
  let sgActs = {};
  const sgHide = () => { $('#g-sg').hidden = true; $('#g-sg').innerHTML = ''; el.classList.remove('gate-asking'); sgActs = {}; };
  const sgShow = (lines, acts) => {
    const box = $('#g-sg'); sgActs = {};
    box.innerHTML = lines.map(([cls, text, raw]) => `<p class="${cls}"${raw ? ' data-noi18n' : ''}>${E(text)}</p>`).join('') + '<div class="sg-btns">' + acts.map(([k, label, fn], i) => { sgActs[k] = fn; return `<button type="button" class="${i ? 'sg-alt' : 'sg-main'}" data-sg="${k}">${label}</button>`; }).join('') + '</div>';
    box.hidden = false; el.classList.add('gate-asking'); setTimeout(() => { fit(); box.querySelector('button')?.focus({preventScroll: true}); box.scrollIntoView({block: 'nearest'}); }, 30);
  };
  el.addEventListener('click', e => { const b = e.target.closest('[data-sg]'); if (!b) return; const fn = sgActs[b.dataset.sg]; sgHide(); fn && fn(); });
  const msg = t => { say('#g-msg', t); sgHide(); el.classList.remove('gate-failed'); $('#g-fix')?.remove(); $('#g-cont')?.remove(); $('#g-cont2')?.remove(); };
  const typed = () => $('#g-name').value.trim().replace(/\s+/g, ' '), first = () => typed().split(' ')[0];
  const ntok = () => tokens(typed()).length;
  const valid = () => step === 1 ? (roleSel || ntok() >= 3) : step === 2 ? !!grade : !!cls;
  const paint = () => {
    el.querySelectorAll('.gp').forEach(p => p.hidden = +p.dataset.s !== step);
    el.querySelectorAll('.gw-steps li[data-s]').forEach(li => { const n = +li.dataset.s; li.classList.toggle('on', n === step); li.classList.toggle('done', n < step); });
    $('#g-back').hidden = step === 1; $('#g-golab').textContent = step === 3 ? 'ادخل إلى المنصة' : 'التالي'; $('#g-go').disabled = !valid();
    $('#g-hi').textContent = roleSel ? (roleSel === 'teacher' ? 'أهلًا بك أستاذنا، اختر الصف الذي تريد الاطلاع عليه.' : 'أهلًا بك، اختر الصف الذي تريد الاطلاع عليه.') : 'أهلًا ' + first() + '، اختر صفّك.';
    $('#g-hi3').textContent = grade ? 'الصف ' + GN[grade] + ' — اختر شعبتك.' : '';
    if (step === 1) $('#g-name').focus();
    setTimeout(fit, 0);
  };
  let roleT = 0;
  const rolePanel = () => { clearTimeout(roleT); roleT = setTimeout(() => {
    const n = ntok(), box = $('#g-role'); let t = '', sub = '';
    /* two names that look like a student's get NO visitor button (that is how dozens of students were lost): only the hint to finish the name.
       The QR page has no name hashes, so with two names it never opens the big buttons; «أنا معلّم أو زائر» under the card is always there. */
    if (n >= 2 && hasIdx() && !W.looksStudent(typed())){
      t = n === 2 ? 'هل أنت معلّم أو زائر؟ ادخل مباشرة:' : 'هذا الاسم ليس في سجلّ الطلاب. إن كنت معلّمًا أو زائرًا فادخل من هنا:';
      sub = n === 2 ? 'إن كنت طالبًا فأكمل اسمك الثلاثي ثم اضغط «التالي».' : 'إن كنت طالبًا فتأكّد من كتابة اسمك كما في سجلّ المدرسة.'; }
    $('#g-role-t').textContent = t; $('#g-role-s').textContent = sub; box.hidden = !t; $('#g-guest').hidden = !!t; setTimeout(fit, 0);
  }, 220); };
  const goRole = role => {
    if (window.LAUNCH){ roleSel = role; $('#g-role').hidden = true; step = 2; msg(''); return paint(); }      /* QR launcher: a class site is still needed, so grade and section come next */
    enterAs(role, typed()); };
  /* the name belongs to a student: say what «teacher / visitor» costs him before letting him through */
  const askRole = role => { clearTimeout(roleT); $('#g-role').hidden = true; sgShow([['sg-t', 'هذا الاسم يشبه اسم طالب في سجلّ المدرسة.'], ['sg-s', 'إن دخلت معلّمًا أو زائرًا فلن يُحفظ تقدّمك باسمك ولن يراه معلمك.']], [
    ['student', 'أنا طالب — أسجّل باسمي', () => { step = 1; roleSel = null; msg(''); paint(); $('#g-guest').hidden = false; }],
    ['notstudent', role === 'teacher' ? 'لست طالبًا — ادخل كمعلّم' : 'لست طالبًا — ادخل كزائر', () => { W.store.set('askStu', true); goRole(role); }]]); };
  el.addEventListener('click', e => { const b = e.target.closest('[data-role]'); if (!b) return;
    if (W.looksStudent(typed())) return askRole(b.dataset.role);
    goRole(b.dataset.role); });
  const nameHint = () => { const n = ntok(); $('#g-nh').textContent = n === 0 ? '' : n === 1 ? 'اكتب اسمك الثلاثي: اسمك ثم اسم أبيك ثم جدّك أو العائلة.' : n === 2 ? 'بقي اسم واحد على الأقل، ثم يعمل زر «التالي».' : '✓ جاهز'; };
  const me3 = (pid, c, full) => ({pid, cls: c.code, name: full.split(' ')[0], full, at: Date.now()});
  /* the sign-in really failed: record it, say why in plain words, and keep «fix my name» as the first way out */
  const failed = why => {
    try { W.relay && W.relay.acc('loginfail', {nm: typed(), cls: cls.code, why}); W.relay && W.relay.flush(); } catch (e) {}
    msg(why === 'ambiguous' ? 'في شعبتك أكثر من طالب بهذا الاسم. تأكّد من اسم أبيك، واكتب اسمك الكامل كما في السجلّ.' : 'لم نجد هذا الاسم في سجلّ الطلاب. تأكّد من كتابة اسمك كما في سجلّ المدرسة.');
    el.classList.add('gate-failed');      /* pressing «enter» again would only repeat the failure: the ways forward are the buttons under the message */
    const f = document.createElement('button'); f.type = 'button'; f.id = 'g-fix'; f.className = 'sg-main'; f.textContent = 'أصحّح اسمي';
    f.onclick = () => { step = 1; msg(''); paint(); const i = $('#g-name'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }; $('#g-msg').after(f);
    const b = document.createElement('button'); b.type = 'button'; b.id = 'g-cont'; b.className = 'gate-link'; b.textContent = 'تابع كضيف بهذا الاسم (لن يظهر تقدّمك لمعلمك)';
    b.onclick = () => enter({pid: null, cls: cls.code, name: first(), guest: typed(), at: Date.now()}, cls); f.after(b);
    const rb = document.createElement('div'); rb.id = 'g-cont2'; rb.className = 'gr-btns gr-after'; rb.innerHTML = '<button type="button" class="gr-b gr-teacher" data-role="teacher">أنا معلّم</button><button type="button" class="gr-b gr-visitor" data-role="visitor">أنا زائر</button>'; b.after(rb); setTimeout(fit, 0);
  };
  const go = () => {
    if (!valid()) return;
    if (step < 3){ if (step === 1) try { W.relay && W.relay.acc('gate', {nm: typed()}); } catch (e) {} step++; msg(''); return paint(); }
    if (step === 3){
      if (window.LAUNCH) return window.LAUNCH(cls, typed(), roleSel);
      const r = W.findStudent(cls.code, typed());
      if (r.status === 'ok') return enter(me3(r.pid, cls, typed()), cls);
      if (r.status !== 'suggest') return failed(r.status);
      msg('');
      const c = R.classes.find(x => x.code === r.code), lines = [['sg-t', r.why === 'section' ? 'وجدنا اسمك في شعبة أخرى. هل هذه شعبتك؟' : 'هل تقصد هذا الاسم؟']];
      if (r.why !== 'section') lines.push(['sg-n', r.typed, true]);
      if (r.why !== 'spelling') lines.push(['sg-c', 'الصف ' + GN[c.grade] + ' — ' + secLabel(c)]);
      return sgShow(lines, [['yes', 'نعم، هذا أنا — ادخل', () => enter(me3(r.pid, c, r.typed), c, r.why)],
        ['no', 'لا، ليس أنا', () => r.alt ? enter(me3(r.alt.pid, cls, typed()), cls) : failed('miss')]]);
    }
  };
  if (pre){ $('#g-name').value = pre; setTimeout(() => {
    nameHint();
    if (preRole){ clearTimeout(roleT); $('#g-guest').hidden = true; return askRole(preRole); }
    if (preCls){ grade = preCls.grade; el.querySelector(`.gate-g[data-g="${grade}"]`)?.setAttribute('aria-pressed', 'true'); secs(); cls = preCls; el.querySelector(`.gate-s[data-c="${cls.code}"]`)?.setAttribute('aria-pressed', 'true'); step = 3; paint(); return go(); }
    rolePanel(); }, 0); }
  $('#g-name').addEventListener('input', () => { sgHide(); nameHint(); rolePanel(); $('#g-go').disabled = !valid(); });
  $('#g-name').addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  const secs = () => { $('#g-secs').innerHTML = R.classes.filter(c => c.grade === grade).map(c => `<button type="button" class="gate-s ${c.track}" data-c="${c.code}" aria-pressed="false">${secLabel(c)}</button>`).join(''); };
  $('#g-grades').addEventListener('click', e => {
    const b = e.target.closest('[data-g]'); if (!b) return; grade = +b.dataset.g; cls = null;
    el.querySelectorAll('.gate-g').forEach(x => x.setAttribute('aria-pressed', x === b));
    secs(); $('#g-go').disabled = false; setTimeout(go, 260);
  });
  $('#g-secs').addEventListener('click', e => {
    const b = e.target.closest('[data-c]'); if (!b) return; cls = R.classes.find(c => c.code === b.dataset.c); msg('');
    el.querySelectorAll('.gate-s').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#g-go').disabled = false;
  });
  $('#g-go').addEventListener('click', go);
  $('#g-back').addEventListener('click', () => { if (step > 1){ step--; if (step === 1) roleSel = null; msg(''); paint(); } });
  $('#g-guest').addEventListener('click', () => { step = 1; paint(); const n = ntok(); $('#g-role-t').textContent = 'اختر صفتك:'; $('#g-role-s').textContent = ''; $('#g-role').hidden = false; $('#g-guest').hidden = true; setTimeout(fit, 0); });
  const fit = () => { const w = $('#g-wrap'); if (!w || !('zoom' in document.body.style)) return; let lo = 0.5, hi = 1, best = 0.5; const ok = z => { w.style.zoom = z; return w.offsetHeight * z <= innerHeight - 24 && w.offsetWidth * z <= innerWidth; };
    if (ok(1)) return; for (let i = 0; i < 8; i++){ const m = (lo + hi) / 2; if (ok(m)){ best = m; lo = m; } else hi = m; } w.style.zoom = best; };
  addEventListener('resize', fit); paint(); setTimeout(fit, 30); setTimeout(fit, 400); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
};
/* a returning student is not asked again: his name stays on the device, and a short welcome says so */
/* the pop-up after entering (25 Nov 2026, his word; replaces the 14 Nov «مراجعة الهيكل» notice): encouragement + what to do for the NEXT exam that is
   not over yet, and the exam simulator named plainly. Shown once per exam on each device (key = subject + date), to students only. */
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS_EN = {'الأحد': 'Sunday', 'الاثنين': 'Monday', 'الثلاثاء': 'Tuesday', 'الأربعاء': 'Wednesday', 'الخميس': 'Thursday', 'الجمعة': 'Friday', 'السبت': 'Saturday'};
const simCount = (sel, sub) => { try { return W.examPool ? W.examPool(sel, sub).reduce((n, x) => n + x.items.length, 0) : 0; } catch (e) { return 0; } };
W.announce = function(){
  const sel = W.sel(), x = W.nextExam && sel && W.nextExam(sel), me = W.me && W.me();
  if (!x || !x.id || !me || W.store.get('role', null) || document.getElementById('ann')) return;
  if (Math.round(x.days) > 1) return;      /* his rule (25 Nov 2026): each subject's message appears the day before its exam (and on its morning) */
  if (x.now) return;                       /* while the class is sitting it: no «start revising» message */
  const KEY = 'ann.nx.' + x.id + '.' + x.d; if (W.store.get(KEY, false)) return;
  const en = document.documentElement.dir === 'ltr', sub = x.id, nSim = simCount(sel, sub), eot = W.scopeCount ? W.scopeCount(sel, sub, 'eot') : 0;
  const dt = new Date(+x.d.slice(0, 4), +x.d.slice(5, 7) - 1, +x.d.slice(8, 10)), n = Math.round(x.days);
  const whenAr = n === 0 ? 'اليوم' : n === 1 ? 'غدًا' : n === 2 ? 'بعد يومين' : `بعد ${n} ${n <= 10 ? 'أيام' : 'يومًا'}`;
  const whenEn = n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`;
  const elec = (x.s || []).some(s => s.k === 'e'), paper = (x.s || []).some(s => s.k === 'p'), am = n === 0;      /* am = the morning of the exam, before it starts */
  const models = W.examModels ? W.examModels(sel, sub) : [];
  const PEN = {'الجزء الكتابي': 'Writing', 'القراءة': 'Reading'};
  const sess = (x.s || []).map(s => { const kind = s.k === 'p' ? (en ? 'paper' : 'ورقي') : (en ? 'electronic' : 'إلكتروني'), nm = s.part ? (en ? PEN[s.part] || s.part : s.part) : '';
    return `<span>${nm ? `${nm} (${kind})` : kind} <bdi dir="ltr">${E(s.t.replace(/ [صم]$/, ''))}</bdi></span>`; }).join('');
  const T = en ? {
    tag: am ? 'Your exam today' : 'Your next exam', h: `${E(x.en)} — ${whenEn}`, d: `${DAYS_EN[x.day] || ''} ${dt.getDate()} ${MONTHS_EN[dt.getMonth()]}${x.startEn ? ` · starts at ${x.startEn}` : ''}`,
    cheer: am ? `Good luck in your ${E(x.en)} exam. Revise calmly and trust what you have learnt.` : 'You are closer to success than you think. A focused revision today and an early night make the difference.',
    rev: am ? (eot ? `A quick look at the <b>“EoT 1 Revision”</b> section in the ${E(x.en)} book.` : `A quick look at the stations of the ${E(x.en)} book.`)
      : (eot ? `Revise the <b>“EoT 1 Revision”</b> section in the ${E(x.en)} book first.` : `Revise the stations of the ${E(x.en)} book.`),
    sim: nSim ? (am ? `If you have time, try a few questions in the <b>exam simulator</b>.` : `Then open the <b>exam simulator</b>: questions on the exam structure, on a screen like Swift Assess, so you live the real exam before it comes.`) : '',
    mod: !am && models.length ? `For extra training, sit the <b>${models.length > 2 ? models.length + ' full practice tests' : models.length === 2 ? 'two full practice tests' : 'full practice test'}</b>, built on the Ministry's test specifications.` : '',
    pc: elec ? `Bring your own laptop, fully charged${paper ? ', and your pens for the paper part' : ''}.` : (paper ? 'Bring your pens.' : ''), go: 'Open the exam simulator', rv: am ? 'Quick revision' : 'Start revising', later: 'Later'
  } : {
    tag: am ? 'اختبارك اليوم' : 'اختبارك القادم', h: `${E(x.ar)} — ${whenAr}`, d: `${E(x.day)} ${dt.getDate()} ${MONTHS[dt.getMonth()]}${x.startAr ? ` · يبدأ ${x.startAr}` : ''}`,
    cheer: am ? `بالتوفيق في اختبار ${E(x.ar)}. راجع بهدوء، وثق بما تعلّمته.` : 'أنت أقرب إلى النجاح مما تظن. مراجعة مركّزة اليوم ونوم مبكر يصنعان الفرق.',
    rev: am ? (eot ? `ألقِ نظرة سريعة على قسم <b>«مراجعة الهيكل»</b> في كتاب ${E(x.ar)}.` : `ألقِ نظرة سريعة على محطات كتاب ${E(x.ar)}.`)
      : (eot ? `راجع أولًا قسم <b>«مراجعة الهيكل»</b> في كتاب ${E(x.ar)}.` : `راجع محطات كتاب ${E(x.ar)}.`),
    sim: nSim ? (am ? `وإن اتسع الوقت فجرّب أسئلة من <b>محاكي الاختبار</b>.` : `ثم ادخل <b>محاكي الاختبار</b>: أسئلة على هيكل الاختبار، بشاشة تشبه Swift Assess، لتعيش جوّ الاختبار قبل موعده.`) : '',
    mod: !am && models.length ? `وللتدريب الإضافي: <b>${models.length > 2 ? models.length + ' اختبارات تدريبية كاملة</b> مبنيّة' : models.length === 2 ? 'اختباران تدريبيان كاملان</b> مبنيّان' : 'اختبار تدريبي كامل</b> مبنيّ'} على مواصفات الوزارة.` : '',
    pc: elec ? `أحضر حاسوبك المحمول الخاص بك مشحونًا${paper ? '، وأقلامك للجزء الورقي' : ''}.` : (paper ? 'أحضر أقلامك.' : ''), go: 'افتح محاكي الاختبار', rv: am ? 'مراجعة سريعة' : 'ابدأ المراجعة', later: 'لاحقًا'
  };
  const d = document.createElement('div'); d.id = 'ann'; d.className = 'ann'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'ann-h');
  d.innerHTML = `<div class="ann-card"><span class="ann-tag">${T.tag}</span>
    <i class="ann-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4"/></svg></i>
    <h2 id="ann-h">${T.h}</h2><p class="ann-d">${T.d}</p>${sess ? `<div class="ann-ss">${sess}</div>` : ''}
    <p>${T.cheer}</p>
    <ol class="ann-list"><li>${T.rev}</li>${T.sim ? `<li>${T.sim}</li>` : ''}${T.mod ? `<li>${T.mod}</li>` : ''}${T.pc ? `<li>${T.pc}</li>` : ''}</ol>
    <div class="ann-row">${nSim ? `<button type="button" class="ann-ok" data-go="sim">${T.go}</button>` : ''}<button type="button" class="${nSim ? 'ann-alt' : 'ann-ok'}" data-go="rev">${T.rv}</button></div>
    <button type="button" class="ann-later" data-go="later">${T.later}</button></div>`;
  const close = () => { W.store.set(KEY, true); d.remove(); document.removeEventListener('keydown', esc); };
  const esc = e => { if (e.key === 'Escape') close(); };
  d.addEventListener('click', e => {
    const b = e.target.closest('[data-go]'); if (e.target !== d && !b) return; close(); const g = b && b.dataset.go;
    if (g === 'rev' || g === 'sim') location.hash = `#/s/${sub}/${eot ? 'eot' : 'general'}`;
    if (g === 'sim') setTimeout(() => { W.openSwift && W.openSwift(sub); }, 450);
  });
  document.addEventListener('keydown', esc);
  setTimeout(() => { if (document.getElementById('gate')) return; document.body.appendChild(d); d.querySelector('.ann-ok').focus({preventScroll: true}); }, 650);
};
/* students who went in as «visitor» or «guest» (the dashboard showed dozens): asked once on that device to sign in with their name */
W.offerStudent = function(){
  const me = W.me && W.me(), role = W.store.get('role', null);
  if ((me && me.pid) || (!me && !role) || W.store.get('askStu', false) || document.getElementById('ann-stu')) return false;
  let nm = (me && me.guest) || W.store.get('roleName', '');
  if (!nm) try { nm = localStorage.getItem('rev1.gname') || ''; } catch (e) {}
  if (!nm || !W.looksStudent(nm)) return false;
  const d = document.createElement('div'); d.id = 'ann-stu'; d.className = 'ann'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'ann-stu-h');
  d.innerHTML = `<div class="ann-card"><h2 id="ann-stu-h">هل أنت طالب؟</h2><p>دخلت من غير تسجيل، فلا يُحفظ تقدّمك باسمك ولا يراه معلمك.</p><p>سجّل باسمك الثلاثي مرة واحدة، وما تدرّبت عليه هنا يبقى معك.</p>
    <div class="ann-row"><button type="button" class="ann-ok" data-go="reg">نعم، أسجّل باسمي</button></div><button type="button" class="ann-later" data-go="no">لست طالبًا</button></div>`;
  d.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (!b) return; W.store.set('askStu', true); d.remove(); if (b.dataset.go === 'reg') W.register(nm); });
  setTimeout(() => { if (document.getElementById('gate') || (W.me() && W.me().pid)) return; document.body.appendChild(d); d.querySelector('.ann-ok').focus({preventScroll: true}); }, 650);
  return true;
};
W.welcomeBack = function(){
  if (W.offerStudent()) return;
  if (!(W.needGate && W.needGate())) W.announce();
  const me = W.me && W.me(); if (!me || sessionStorage.getItem('rev1.wb')) return;
  try { sessionStorage.setItem('rev1.wb', '1'); } catch(e){}
  setTimeout(() => W.toast('أهلًا بعودتك يا ' + me.name + ' 👋 تقدّمك محفوظ'), 700);
};
})();
