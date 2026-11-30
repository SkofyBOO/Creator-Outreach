/* Creator Outreach — Firebase bridge.
   Gives the page the same `window.claude.use('db' | 'user' | 'downloads')` interface it had as a
   Claude artifact, backed by Firebase Auth (Google sign-in) + Cloud Firestore.
   Access control lives in firestore.rules; this file only mirrors it in the UI. */
(function(){
  'use strict';
  // One official address: the Firebase-hosted site (same origin as sign-in, so it works in every browser)
  if (/\.github\.io$/i.test(location.hostname) && window.FIREBASE_CONFIG) { location.replace('https://' + window.FIREBASE_CONFIG.authDomain + '/' + location.hash); return; }
  const fb = window.firebase;
  const ready = !!(fb && window.FIREBASE_CONFIG);
  let auth = null, fs = null;
  if (ready) {
    fb.initializeApp(window.FIREBASE_CONFIG);
    auth = fb.auth();
    fs = fb.firestore();
    try { fs.settings({ ignoreUndefinedProperties: true }); } catch (e) {}
  }

  const isAr = () => false; // sign-in screens and access manager are always in English
  const T = {
    ar: { title:'Creator Outreach', sub:'سجّل دخول بحساب جوجل عشان تفتح الصفحة.', signin:'تسجيل الدخول بجوجل',
      noAccess:'حسابك لسه مالوش صلاحية على الصفحة دي.', ask:'ابعت الإيميل ده للـ Owner عشان يضيفك:', signout:'تسجيل خروج',
      access:'👥 الصلاحيات', accessT:'مين يقدر يفتح الصفحة', email:'الإيميل', role:'الصلاحية', add:'ضيف', remove:'شيل',
      owner:'Owner', close:'قفل', loading:'بيحمّل…',
      badEmail:'اكتب إيميل صحيح', popup:'المتصفح منع نافذة تسجيل الدخول. اسمح بالـ pop-ups للموقع ده (من أيقونة القفل جنب اللينك) وجرّب تاني.',imp:'⬆ استيراد داتا (ملف JSON)',impOk:'اتنقل: ',impErr:'الملف ده مش مظبوط', err:'حصلت مشكلة: ' },
    en: { title:'Creator Outreach', sub:'Sign in with your Google account to open the page.', signin:'Sign in with Google',
      noAccess:'Your account doesn\'t have access to this page yet.', ask:'Send this email to the owner so they can add you:', signout:'Sign out',
      access:'👥 Access', accessT:'Who can open this page', email:'Email', role:'Access', add:'Add', remove:'Remove',
      owner:'Owner', close:'Close', loading:'Loading…',
      badEmail:'Enter a valid email', popup:'The browser blocked the sign-in window. Allow pop-ups for this site (lock icon next to the address) and try again.',imp:'⬆ Import data (JSON file)',impOk:'Imported: ',impErr:'That file is not valid', err:'Something went wrong: ' }
  };
  const t = k => (isAr() ? T.ar : T.en)[k];
  const ROLES = [
    { v:'admin',   l:'Admin',           d:'Campaigns, settings, creators, owners list and imports. Everything except access.' },
    { v:'manager', l:'Creator Manager', d:'Statuses, notes, follow-ups, owners, video links, favorites, usernames. Can add creators.' },
    { v:'viewer',  l:'Viewer',          d:'Sees everything and can download Excel. No edits.' }
  ];
  const roleOf = r => r === 'editor' ? 'admin' : (ROLES.some(x => x.v === r) ? r : 'viewer');
  const roleLabel = r => r === 'owner' ? 'Owner' : ROLES.find(x => x.v === roleOf(r)).l;
  const WRITE = ['owner', 'admin', 'editor', 'manager'], ADMIN = ['owner', 'admin', 'editor'];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  /* ---------- gate (sign-in / no access) ---------- */
  const css = document.createElement('style');
  css.textContent = `
  .gate{position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;background:#0f0d14;color:#eee;font-family:inherit;padding:24px}
  .gate .gc{max-width:420px;width:100%;background:#1a1722;border:1px solid #2c2838;border-radius:18px;padding:28px;text-align:center}
  .gate h1{margin:0 0 8px;font-size:24px}.gate p{color:#b9b3c6;margin:8px 0 18px;line-height:1.6}
  .gate code{display:inline-block;background:#0f0d14;border:1px solid #2c2838;border-radius:8px;padding:6px 10px;margin:4px 0 16px;direction:ltr}
  .gbtn{display:inline-flex;align-items:center;gap:10px;border:0;border-radius:12px;padding:12px 18px;font:inherit;font-weight:700;cursor:pointer;background:#fff;color:#222}
  .gbtn.sec{background:transparent;color:#ddd;border:1px solid #3a3548;font-weight:600}
  .acct{position:fixed;bottom:14px;inset-inline-start:14px;z-index:800;display:flex;gap:6px;align-items:center;background:#1a1722;border:1px solid #2c2838;border-radius:999px;padding:5px 6px 5px 12px;font-size:12px;color:#cfc9da;box-shadow:0 6px 24px rgba(0,0,0,.35)}
  .acct button{border:1px solid #3a3548;background:#24202e;color:#eee;border-radius:999px;padding:5px 10px;font:inherit;cursor:pointer}
  .acct button:hover{border-color:#ff8a3d}
  .accd{position:fixed;inset:0;z-index:8500;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px}
  .accd .ac{background:#1a1722;border:1px solid #2c2838;border-radius:16px;padding:20px;width:min(640px,100%);max-height:85vh;overflow:auto;color:#eee}
  .accd h2{margin:0 0 12px;font-size:18px}.accd table{width:100%;border-collapse:collapse;margin-bottom:14px}
  .accd td{padding:8px 4px;border-bottom:1px solid #2c2838;font-size:14px}.accd td.e{direction:ltr;text-align:start}
  .accd select,.accd input{background:#0f0d14;color:#eee;border:1px solid #3a3548;border-radius:8px;padding:8px;font:inherit}
  .accd .row2{display:flex;gap:8px;flex-wrap:wrap}.accd .row2 input{flex:1 1 220px;direction:ltr}
  .accd .x{border:0;background:transparent;color:#ff6b7a;cursor:pointer;font:inherit}
  .accd .ft{display:flex;justify-content:flex-end;margin-top:14px}
  .accd .msg{color:#ffb27a;font-size:13px;min-height:18px;margin-top:6px}
  .accd .sub{color:#a9a2b8;font-size:13px;margin:-4px 0 14px}
  .acl{display:flex;flex-direction:column;border:1px solid #2c2838;border-radius:12px;overflow:hidden;margin-bottom:14px}
  .acl .mr{display:grid;grid-template-columns:1fr 210px 74px;gap:10px;align-items:center;padding:8px 10px;border-bottom:1px solid #2c2838}
  .acl .mr:last-child{border-bottom:0}.acl .e{direction:ltr;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px}
  .acl .ow{display:flex;align-items:center;gap:8px;font-weight:700;padding:0 12px}.acl .dim{padding:10px;color:#8d869c}
  .addrow{display:grid;grid-template-columns:1fr 210px auto;gap:8px}
  .addrow input{background:#0f0d14;color:#eee;border:1px solid #3a3548;border-radius:10px;padding:10px 12px;font:inherit;min-width:0}
  .addrow input:focus{outline:2px solid #ff8a3d;outline-offset:1px}
  .rdd{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;min-height:40px;background:#24202e;color:#eee;border:1px solid #3a3548;border-radius:10px;padding:8px 12px;font:inherit;font-weight:600;cursor:pointer;text-align:start}
  .rdd:hover{border-color:#5a5370}.rdd[aria-expanded="true"]{border-color:#ff8a3d;box-shadow:0 0 0 3px rgba(255,138,61,.18)}
  .rdd:focus-visible{outline:2px solid #ff8a3d;outline-offset:2px}.rdd .rl{display:flex;align-items:center;gap:8px;white-space:nowrap}.rch{flex:none;opacity:.7}
  .rdot{display:inline-block;width:9px;height:9px;border-radius:50%;flex:none;background:#8d869c}
  .r-owner{background:#ffc83c}.r-admin{background:#ff8a3d}.r-manager{background:#4aa3ff}.r-viewer{background:#8d869c}
  .rmn{position:fixed;z-index:9600;background:#1f1b29;border:1px solid #3a3548;border-radius:14px;padding:6px;box-shadow:0 18px 50px rgba(0,0,0,.55);display:flex;flex-direction:column;gap:2px}
  .rmi{display:grid;grid-template-columns:14px 1fr auto;gap:10px;align-items:start;text-align:start;background:transparent;border:0;color:#eee;border-radius:10px;padding:10px;font:inherit;cursor:pointer}
  .rmi .rdot{margin-top:5px}.rmi b{display:block;font-size:14px}.rmi small{display:block;color:#a9a2b8;font-size:12px;line-height:1.45;margin-top:2px}
  .rmi em{font-style:normal;color:#ff8a3d;font-weight:700}.rmi:hover,.rmi:focus{background:#2a2537;outline:none}.rmi.on{background:#2a2537}
  .accd .x{border:1px solid transparent;border-radius:8px;padding:6px 8px}.accd .x:hover{border-color:#5a2a33;background:rgba(255,77,94,.1)}
  .rhelp{margin:10px 0 0;font-size:13px;color:#cfc9da}.rhelp summary{cursor:pointer;color:#a9a2b8}
  .rhelp ul{list-style:none;padding:0;margin:8px 0 0;display:flex;flex-direction:column;gap:6px}.rhelp li{display:flex;gap:8px;align-items:baseline;line-height:1.45}
  .accd .ft{justify-content:space-between;align-items:center}.accd .imp{cursor:pointer;font-size:13px}
  @media (max-width:560px){.acl .mr,.addrow{grid-template-columns:1fr}}`;
  document.head.appendChild(css);

  let gateEl = null;
  function gate(html){
    if (!gateEl) { gateEl = document.createElement('div'); gateEl.className = 'gate'; document.body.appendChild(gateEl); }
    gateEl.dir = isAr() ? 'rtl' : 'ltr';
    gateEl.innerHTML = `<div class="gc">${html}</div>`;
    gateEl.style.display = 'flex';
  }
  function ungate(){ if (gateEl) gateEl.style.display = 'none'; }
  const gIcon = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

  function showSignIn(note){
    gate(`<h1>${t('title')}</h1><p>${t('sub')}</p><button type="button" class="gbtn" id="gsi">${gIcon}${t('signin')}</button>${note ? `<p style="color:#ffb27a">${esc(note)}</p>` : ''}`);
    gateEl.querySelector('#gsi').onclick = async () => {
      const prov = new fb.auth.GoogleAuthProvider(); prov.setCustomParameters({ prompt: 'select_account' });
      // On the Firebase-hosted address sign-in is same-origin, so a full-page redirect works everywhere.
      if (location.hostname === window.FIREBASE_CONFIG.authDomain) { try { await auth.signInWithRedirect(prov); } catch (e) { showSignIn(t('err') + (e && (e.code || e.message))); } return; }
      try { await auth.signInWithPopup(prov); }
      catch (e) {
        if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) { showSignIn(t('popup')); return; }
        if (e && e.code === 'auth/popup-closed-by-user') return;
        showSignIn(t('err') + (e && (e.code || e.message)));
      }
    };
  }
  function showNoAccess(email){
    gate(`<h1>${t('title')}</h1><p>${t('noAccess')}</p><p style="margin-bottom:4px">${t('ask')}</p><code>${esc(email)}</code><br><button type="button" class="gbtn sec" id="gso">${t('signout')}</button>`);
    gateEl.querySelector('#gso').onclick = () => auth.signOut();
  }

  /* ---------- session ---------- */
  let session = null; // {uid,email,name,role}
  let resolveSession; const sessionReady = new Promise(r => resolveSession = r);
  const lower = e => String(e || '').trim().toLowerCase();

  if (ready) {
    gate(`<p>${t('loading')}</p>`);
    auth.getRedirectResult().catch(e => { if (e && e.code) showSignIn(t('err') + e.code); });
    let first = true;
    auth.onAuthStateChanged(async u => {
      if (!first) { location.reload(); return; } // sign-in / sign-out after load → start clean
      first = false;
      if (!u) { showSignIn(); return; }
      const email = lower(u.email);
      let role = null;
      try { const m = await fs.doc('members/' + email).get(); if (m.exists) role = (m.data() || {}).role || 'viewer'; }
      catch (e) { role = null; }
      if (!role) { showNoAccess(u.email); return; }
      session = { uid: u.uid, email, name: u.displayName || u.email, role };
      window.__coRole = role;
      try { await fs.doc('users/' + u.uid).set({ name: session.name, email, at: Date.now() }, { merge: true }); } catch (e) {}
      ungate(); account(); resolveSession(session);
      // creator list lives in Firestore (not in the public page source)
      fs.doc('base/all').onSnapshot(d => {
        try { const l = d.exists ? JSON.parse((d.data() || {}).j || '[]') : []; if (window.__setBase) window.__setBase(l); } catch (e) {}
      }, () => {});
    });
  } else {
    setTimeout(() => gate('<h1>Creator Outreach</h1><p>Firebase failed to load. Check your connection and refresh.</p>'), 0);
  }

  /* ---------- account chip + access manager ---------- */
  function account(){
    let a = document.querySelector('.acct');
    if (!a) { a = document.createElement('div'); a.className = 'acct'; document.body.appendChild(a); }
    a.innerHTML = `<span>${esc(session.email)} · <b>${roleLabel(session.role)}</b></span>${session.role === 'owner' ? `<button type="button" id="accb">${t('access')}</button>` : (ADMIN.includes(session.role) ? '<button type="button" id="accim">⬆ Import</button>' : '')}<button type="button" id="acco">${t('signout')}</button>`;
    a.querySelector('#acco').onclick = () => auth.signOut();
    const b = a.querySelector('#accb'); if (b) b.onclick = accessDlg;
    const im = a.querySelector('#accim'); if (im) im.onclick = importDlg;
  }
  /* custom dropdown (matches the page's menus) */
  const CHEV = '<svg class="rch" width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  let openDD = null;
  function closeDD(){ if (openDD) { openDD.m.remove(); openDD.b.setAttribute('aria-expanded', 'false'); openDD = null; } }
  document.addEventListener('click', e => { if (openDD && !openDD.m.contains(e.target) && !openDD.b.contains(e.target)) closeDD(); }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && openDD) { const b = openDD.b; closeDD(); b.focus(); e.stopPropagation(); } }, true);
  const ddBtn = (val, attrs) => `<button type="button" class="rdd" aria-haspopup="listbox" aria-expanded="false" data-v="${val}" ${attrs || ''}><span class="rl"><i class="rdot r-${roleOf(val)}"></i>${roleLabel(val)}</span>${CHEV}</button>`;
  function openRoleMenu(btn, onPick){
    if (openDD && openDD.b === btn) { closeDD(); return; }
    closeDD();
    const cur = roleOf(btn.dataset.v);
    const m = document.createElement('div'); m.className = 'rmn'; m.setAttribute('role', 'listbox');
    m.innerHTML = ROLES.map(r => `<button type="button" role="option" class="rmi${r.v === cur ? ' on' : ''}" aria-selected="${r.v === cur}" data-v="${r.v}"><i class="rdot r-${r.v}"></i><span><b>${r.l}</b><small>${r.d}</small></span>${r.v === cur ? '<em>✓</em>' : ''}</button>`).join('');
    document.body.appendChild(m);
    const rc = btn.getBoundingClientRect(), mw = Math.max(rc.width, 320);
    let left = Math.min(rc.left, window.innerWidth - mw - 8), top = rc.bottom + 6;
    m.style.width = mw + 'px'; m.style.left = Math.max(8, left) + 'px';
    const mh = m.offsetHeight; if (top + mh > window.innerHeight - 8 && rc.top - mh - 6 > 8) top = rc.top - mh - 6;
    m.style.top = top + 'px';
    btn.setAttribute('aria-expanded', 'true'); openDD = { m, b: btn };
    m.addEventListener('click', e => { const it = e.target.closest('[data-v]'); if (!it) return; const v = it.dataset.v; closeDD(); btn.dataset.v = v; btn.querySelector('.rl').innerHTML = `<i class="rdot r-${v}"></i>${roleLabel(v)}`; onPick && onPick(v); btn.focus(); });
    m.addEventListener('keydown', e => { const it = [...m.querySelectorAll('.rmi')], i = it.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); it[(i + 1) % it.length].focus(); } else if (e.key === 'ArrowUp') { e.preventDefault(); it[(i - 1 + it.length) % it.length].focus(); } else if (e.key === 'Tab') closeDD(); });
    (m.querySelector('.rmi.on') || m.querySelector('.rmi')).focus({ preventScroll: true });
  }

  async function importFile(f, msg){
    let docs; try { docs = JSON.parse(await f.text()); } catch (x) { msg.textContent = t('impErr'); return; }
    if (!docs || typeof docs !== 'object' || Array.isArray(docs)) { msg.textContent = t('impErr'); return; }
    const paths = Object.keys(docs).filter(p => /^[A-Za-z0-9_-]+\/[^/]+$/.test(p) && !p.startsWith('members/') && !p.startsWith('users/'));
    let n = 0;
    for (const p of paths) { try { await fs.doc(p).set(docs[p], { merge: true }); n++; msg.textContent = t('impOk') + n + ' / ' + paths.length; } catch (x) { msg.textContent = t('err') + p + ' — ' + (x.code || x.message); return; } }
    msg.textContent = t('impOk') + n + ' / ' + paths.length + ' ✓';
  }

  function accessDlg(){
    const w = document.createElement('div'); w.className = 'accd'; w.dir = 'ltr';
    w.innerHTML = `<div class="ac" role="dialog" aria-modal="true" aria-labelledby="acct"><h2 id="acct">${t('accessT')}</h2>
      <p class="sub">People sign in with Google. Only the emails listed here can open the page.</p>
      <div class="acl" id="accl"><div class="dim">${t('loading')}</div></div>
      <div class="addrow"><input id="acce" type="email" placeholder="name@gmail.com" aria-label="${t('email')}">${ddBtn('manager', 'id="accr" aria-label="' + t('role') + '"')}<button type="button" class="gbtn" id="acca">${t('add')}</button></div>
      <div class="msg" id="accm" role="status"></div>
      <details class="rhelp"><summary>What can each role do?</summary><ul>${ROLES.map(r => `<li><i class="rdot r-${r.v}"></i><b>${r.l}:</b> ${r.d}</li>`).join('')}<li><i class="rdot r-owner"></i><b>Owner:</b> everything, including who has access.</li></ul></details>
      <div class="ft"><label class="gbtn sec imp">${t('imp')}<input type="file" id="accf" accept=".json,application/json" hidden></label><button type="button" class="gbtn sec" id="accc">${t('close')}</button></div></div>`;
    document.body.appendChild(w);
    const close = () => { closeDD(); unsub && unsub(); w.remove(); document.removeEventListener('keydown', esc1, true); };
    const esc1 = e => { if (e.key === 'Escape' && !openDD) close(); };
    document.addEventListener('keydown', esc1, true);
    w.addEventListener('click', e => { if (e.target === w) close(); });
    w.querySelector('#accc').onclick = close;
    const list = w.querySelector('#accl'), msg = w.querySelector('#accm');
    const setRole = async (em, v) => { try { await fs.doc('members/' + em).set({ role: v, by: session.email, at: Date.now() }, { merge: true }); msg.textContent = em + ' → ' + roleLabel(v); } catch (x) { msg.textContent = t('err') + (x.code || x.message); } };
    const unsub = fs.collection('members').onSnapshot(s => {
      const own = [], rest = [];
      s.docs.sort((a, b) => a.id.localeCompare(b.id)).forEach(d => { const r = (d.data() || {}).role;
        if (r === 'owner') own.push(`<div class="mr"><span class="e">${esc(d.id)}</span><span class="ow"><i class="rdot r-owner"></i>Owner</span><span></span></div>`);
        else rest.push(`<div class="mr"><span class="e">${esc(d.id)}</span>${ddBtn(r, 'data-e="' + esc(d.id) + '" aria-label="Role for ' + esc(d.id) + '"')}<button type="button" class="x" data-x="${esc(d.id)}" aria-label="Remove ${esc(d.id)}">${t('remove')}</button></div>`); });
      list.innerHTML = own.concat(rest).join('') || `<div class="dim">—</div>`;
    }, e => { msg.textContent = t('err') + (e.code || e.message); });
    list.addEventListener('click', async e => {
      const b = e.target.closest('.rdd[data-e]'); if (b) { openRoleMenu(b, v => setRole(b.dataset.e, v)); return; }
      const x = e.target.closest('[data-x]'); if (!x) return;
      if (!x.dataset.sure) { x.dataset.sure = 1; x.textContent = 'Sure?'; setTimeout(() => { if (x.isConnected) { delete x.dataset.sure; x.textContent = t('remove'); } }, 3000); return; }
      try { await fs.doc('members/' + x.dataset.x).delete(); msg.textContent = x.dataset.x + ' removed'; } catch (y) { msg.textContent = t('err') + (y.code || y.message); } });
    const rb = w.querySelector('#accr'); rb.onclick = () => openRoleMenu(rb);
    w.querySelector('#accf').onchange = e => { const f = e.target.files && e.target.files[0]; if (f) importFile(f, msg); };
    const add = async () => {
      const em = lower(w.querySelector('#acce').value);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em) || em === session.email) { msg.textContent = t('badEmail'); return; }
      try { await fs.doc('members/' + em).set({ role: rb.dataset.v, by: session.email, at: Date.now() }); w.querySelector('#acce').value = ''; msg.textContent = em + ' added as ' + roleLabel(rb.dataset.v); }
      catch (y) { msg.textContent = t('err') + (y.code || y.message); }
    };
    w.querySelector('#acca').onclick = add;
    w.querySelector('#acce').addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
    setTimeout(() => w.querySelector('#acce').focus(), 0);
  }
  function importDlg(){ // admins (not owner) get import without the access list
    const w = document.createElement('div'); w.className = 'accd'; w.dir = 'ltr';
    w.innerHTML = `<div class="ac" role="dialog" aria-modal="true" aria-label="Import"><h2>Import data</h2><p class="sub">Adds or updates records from a JSON file. Existing fields not in the file are kept.</p><div class="msg" id="accm" role="status"></div><div class="ft"><label class="gbtn sec imp">${t('imp')}<input type="file" id="accf" accept=".json,application/json" hidden></label><button type="button" class="gbtn sec" id="accc">${t('close')}</button></div></div>`;
    document.body.appendChild(w);
    const msg = w.querySelector('#accm');
    w.querySelector('#accc').onclick = () => w.remove(); w.addEventListener('click', e => { if (e.target === w) w.remove(); });
    w.querySelector('#accf').onchange = e => { const f = e.target.files && e.target.files[0]; if (f) importFile(f, msg); };
  }

  /* ---------- the `claude.use` interface the page expects ---------- */
  const wrapSnap = s => ({ docs: s.docs.map(d => ({ id: d.id, exists: d.exists, data: () => d.data() })), metadata: { fromCache: s.metadata.fromCache } });
  function mapErr(e){ const c = e && e.code; const m = { 'permission-denied':'invalid_argument', 'resource-exhausted':'quota_exceeded', 'unavailable':'unavailable', 'deadline-exceeded':'unavailable' }; const x = new Error(e && e.message); x.code = m[c] || c; return x; }
  const dbApi = {
    collection: p => ({
      onSnapshot: (next, err) => fs.collection(p).onSnapshot(s => next(wrapSnap(s)), e => err && err(mapErr(e))),
      doc: id => dbApi.doc(p + '/' + id)
    }),
    doc: p => ({
      set: d => fs.doc(p).set(d).catch(e => { throw mapErr(e); }),
      update: d => fs.doc(p).update(d).catch(e => { throw mapErr(e); }),
      delete: () => fs.doc(p).delete().catch(e => { throw mapErr(e); }),
      get: () => fs.doc(p).get().then(d => ({ id: d.id, exists: d.exists, data: () => d.data() }))
    })
  };
  const names = {};
  const userApi = {
    id: async () => session && session.uid,
    can: async what => !!session && (what !== 'data.write' || WRITE.includes(session.role)),
    profiles: async ids => {
      const out = {};
      await Promise.all(ids.map(async i => {
        if (!(i in names)) { try { const d = await fs.doc('users/' + i).get(); names[i] = d.exists ? ((d.data() || {}).name || '') : ''; } catch (e) { names[i] = ''; } }
        out[i] = { name: names[i] };
      }));
      return out;
    },
    search: async () => { try { const s = await fs.collection('users').get(); return s.docs.map(d => ({ id: d.id, name: (d.data() || {}).name || '' })); } catch (e) { return []; } }
  };
  const dlApi = {
    save: async ({ filename, data }) => {
      const blob = data instanceof Blob ? data : new Blob([data], { type: 'application/octet-stream' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename || 'download';
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    }
  };
  window.claude = {
    use: async name => {
      if (name === 'downloads') return dlApi;
      if (!ready) return null;
      const s = await sessionReady;
      if (!s) return null;
      if (name === 'db') return dbApi;
      if (name === 'user') return userApi;
      return null;
    }
  };
})();
