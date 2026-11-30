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
      editor:'Editor — يعدّل الحالات والنوتس', viewer:'Viewer — يشوف بس', owner:'Owner', close:'قفل', loading:'بيحمّل…',
      badEmail:'اكتب إيميل صحيح', popup:'المتصفح منع نافذة تسجيل الدخول. اسمح بالـ pop-ups للموقع ده (من أيقونة القفل جنب اللينك) وجرّب تاني.',imp:'⬆ استيراد داتا (ملف JSON)',impOk:'اتنقل: ',impErr:'الملف ده مش مظبوط', err:'حصلت مشكلة: ' },
    en: { title:'Creator Outreach', sub:'Sign in with your Google account to open the page.', signin:'Sign in with Google',
      noAccess:'Your account doesn\'t have access to this page yet.', ask:'Send this email to the owner so they can add you:', signout:'Sign out',
      access:'👥 Access', accessT:'Who can open this page', email:'Email', role:'Access', add:'Add', remove:'Remove',
      editor:'Editor — can change statuses and notes', viewer:'Viewer — read only', owner:'Owner', close:'Close', loading:'Loading…',
      badEmail:'Enter a valid email', popup:'The browser blocked the sign-in window. Allow pop-ups for this site (lock icon next to the address) and try again.',imp:'⬆ Import data (JSON file)',impOk:'Imported: ',impErr:'That file is not valid', err:'Something went wrong: ' }
  };
  const t = k => (isAr() ? T.ar : T.en)[k];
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
  .accd .ac{background:#1a1722;border:1px solid #2c2838;border-radius:16px;padding:20px;width:min(560px,100%);max-height:85vh;overflow:auto;color:#eee}
  .accd h2{margin:0 0 12px;font-size:18px}.accd table{width:100%;border-collapse:collapse;margin-bottom:14px}
  .accd td{padding:8px 4px;border-bottom:1px solid #2c2838;font-size:14px}.accd td.e{direction:ltr;text-align:start}
  .accd select,.accd input{background:#0f0d14;color:#eee;border:1px solid #3a3548;border-radius:8px;padding:8px;font:inherit}
  .accd .row2{display:flex;gap:8px;flex-wrap:wrap}.accd .row2 input{flex:1 1 220px;direction:ltr}
  .accd .x{border:0;background:transparent;color:#ff6b7a;cursor:pointer;font:inherit}
  .accd .ft{display:flex;justify-content:flex-end;margin-top:14px}
  .accd .msg{color:#ffb27a;font-size:13px;min-height:18px;margin-top:6px}`;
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
    a.innerHTML = `<span>${esc(session.email)}</span>${session.role === 'owner' ? `<button type="button" id="accb">${t('access')}</button>` : ''}<button type="button" id="acco">${t('signout')}</button>`;
    a.querySelector('#acco').onclick = () => auth.signOut();
    const b = a.querySelector('#accb'); if (b) b.onclick = accessDlg;
  }
  function accessDlg(){
    const w = document.createElement('div'); w.className = 'accd'; w.dir = isAr() ? 'rtl' : 'ltr';
    w.innerHTML = `<div class="ac" role="dialog" aria-modal="true" aria-label="${t('accessT')}"><h2>${t('accessT')}</h2><table><tbody id="accl"><tr><td>${t('loading')}</td></tr></tbody></table>
      <div class="row2"><input id="acce" type="email" placeholder="name@gmail.com" aria-label="${t('email')}"><select id="accr" aria-label="${t('role')}"><option value="editor">${t('editor')}</option><option value="viewer">${t('viewer')}</option></select><button type="button" class="gbtn" id="acca">${t('add')}</button></div>
      <div class="msg" id="accm"></div><div class="ft" style="justify-content:space-between"><label class="gbtn sec" style="cursor:pointer">${t('imp')}<input type="file" id="accf" accept=".json,application/json" hidden></label><button type="button" class="gbtn sec" id="accc">${t('close')}</button></div></div>`;
    document.body.appendChild(w);
    const close = () => { unsub && unsub(); w.remove(); };
    w.addEventListener('click', e => { if (e.target === w) close(); });
    w.querySelector('#accc').onclick = close;
    const list = w.querySelector('#accl'), msg = w.querySelector('#accm');
    const roleSel = (r, e) => `<select data-e="${esc(e)}"><option value="editor"${r === 'editor' ? ' selected' : ''}>${t('editor')}</option><option value="viewer"${r !== 'editor' ? ' selected' : ''}>${t('viewer')}</option></select>`;
    const unsub = fs.collection('members').onSnapshot(s => {
      const rows = [];
      s.docs.sort((a, b) => a.id.localeCompare(b.id)).forEach(d => (d.data() || {}).role === 'owner' ? rows.unshift(`<tr><td class="e">${esc(d.id)}</td><td>${t('owner')}</td><td></td></tr>`) : rows.push(`<tr><td class="e">${esc(d.id)}</td><td>${roleSel((d.data() || {}).role, d.id)}</td><td><button type="button" class="x" data-x="${esc(d.id)}">${t('remove')}</button></td></tr>`));
      list.innerHTML = rows.join('');
    }, e => { msg.textContent = t('err') + (e.code || e.message); });
    list.addEventListener('change', async e => { const s = e.target.closest('select[data-e]'); if (!s) return;
      try { await fs.doc('members/' + s.dataset.e).set({ role: s.value, by: session.email, at: Date.now() }, { merge: true }); } catch (x) { msg.textContent = t('err') + (x.code || x.message); } });
    list.addEventListener('click', async e => { const x = e.target.closest('[data-x]'); if (!x) return;
      try { await fs.doc('members/' + x.dataset.x).delete(); } catch (y) { msg.textContent = t('err') + (y.code || y.message); } });
    w.querySelector('#accf').onchange = async e => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      let docs; try { docs = JSON.parse(await f.text()); } catch (x) { msg.textContent = t('impErr'); return; }
      if (!docs || typeof docs !== 'object' || Array.isArray(docs)) { msg.textContent = t('impErr'); return; }
      const paths = Object.keys(docs).filter(p => /^[A-Za-z0-9_-]+\/[^/]+$/.test(p) && !p.startsWith('members/') && !p.startsWith('users/'));
      let n = 0;
      for (const p of paths) { try { await fs.doc(p).set(docs[p], { merge: true }); n++; msg.textContent = t('impOk') + n + ' / ' + paths.length; } catch (x) { msg.textContent = t('err') + p + ' — ' + (x.code || x.message); return; } }
      msg.textContent = t('impOk') + n + ' / ' + paths.length + ' ✓';
    };
    w.querySelector('#acca').onclick = async () => {
      const em = lower(w.querySelector('#acce').value);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em) || em === session.email) { msg.textContent = t('badEmail'); return; }
      try { await fs.doc('members/' + em).set({ role: w.querySelector('#accr').value, by: session.email, at: Date.now() }); w.querySelector('#acce').value = ''; msg.textContent = ''; }
      catch (y) { msg.textContent = t('err') + (y.code || y.message); }
    };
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
    can: async what => !!session && (what !== 'data.write' || session.role === 'owner' || session.role === 'editor'),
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
