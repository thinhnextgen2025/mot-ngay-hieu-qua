/* Kết nối máy chủ. Cùng một giao diện cho 2 đường:
   - fb  : github.io → Firebase (đăng nhập, đọc dữ liệu đã lọc, gửi thao tác cho VPS kiểm)
   - http: chạy thử trên VPS (cookie + SSE)
   NET = { me, state(), outlets(), act(b), onChange(f), logout(), pass(o,n), users(), reset(u) } */
/* trang đăng nhập chung (github.io/mot-ngay-hieu-qua/), phần đơn hàng ở /don-hang/ */
const LOGIN = '../';
export const isFB = location.hostname.endsWith('github.io') || new URLSearchParams(location.search).has('fb');

export async function connect() { return isFB ? fbNet() : httpNet(); }

/* ---------- HTTP (chạy thử) ---------- */
async function httpNet() {
  const call = async (p, body) => {
    const r = await fetch('api/' + p, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
    if (r.status === 401) { location.href = 'login.html'; throw new Error('401'); }
    let j = {}; try { j = await r.json(); } catch (_) {}
    if (!r.ok) throw new Error(j.err || 'Lỗi ' + r.status); return j;
  };
  const me = await call('me');
  let ver = 0; const L = [];
  try { const es = new EventSource('api/events'); es.onmessage = e => { const v = +e.data; if (v !== ver) { ver = v; L.forEach(f => f()); } }; } catch (_) {}
  return {
    me,
    state: async () => { const j = await call('state'); ver = j.ver; return j.st; },
    outlets: () => call('outlets'),
    act: b => call('act', b),
    onChange: f => L.push(f),
    logout: async () => { try { await call('logout', {}); } catch (_) {} location.href = 'login.html'; },
    pass: (o, n) => call('pass', { old: o, new: n }),
    users: () => call('admin/users'),
    reset: u => call('admin/reset', { u })
  };
}

/* ---------- Firebase (github.io) ---------- */
async function fbNet() {
  const [{ initializeApp }, A, F, { CFG }] = await Promise.all([import('../fbsdk/firebase-app.js'), import('../fbsdk/firebase-auth.js'), import('../fbsdk/firebase-firestore.js'), import('../cfg.js')]);
  /* 09/12 · chung phiên với Một ngày hiệu quả (cùng tên app Firebase 'mnhq', cùng github.io/mot-ngay-hieu-qua): đăng nhập 1 lần ở trang chính */
  const app = initializeApp(CFG, 'mnhq'), auth = A.getAuth(app), db = F.getFirestore(app);
  const EMB = new URLSearchParams(location.search).has('embed');
  const toLogin = e => { if (EMB) { document.getElementById('boot') && (document.getElementById('boot').innerHTML = '<p>Phiên đăng nhập đã hết. Tải lại trang app để đăng nhập.</p>'); } else location.replace(LOGIN + (e ? '?e=' + e : '')); };
  const unz = async b64 => { const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); return JSON.parse(await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).text()); };
  const u = await new Promise(r => { const off = A.onAuthStateChanged(auth, x => { off(); r(x); }); });
  if (!u) { toLogin(); throw new Error('401'); }
  const s = await F.getDoc(F.doc(db, 'me', u.uid));
  if (!s.exists()) { if (EMB) { const b = document.getElementById('boot'); if (b) b.innerHTML = '<p>Tài khoản này chưa có quyền dùng phần đơn hàng NPP TG3. Nhắn anh Thịnh.</p>'; throw new Error('noacc'); } await A.signOut(auth); toLogin('noacc'); throw new Error('401'); }
  const me = s.data();
  let ST = null, ver = 0, vS = 0, sig = '', first; const ready = new Promise(r => first = r); let L = [];
  /* 10/12 · chỉ vẽ lại khi dữ liệu mình thấy thật sự đổi (người khác "đã đọc" không làm cả màn hình vẽ lại) */
  const mine = o => JSON.stringify(Object.assign({}, o, { seen: (o.seen || {})[me.id], seenTh: (o.seenTh || {})[me.id] }));
  F.onSnapshot(F.doc(db, 'views', me.view), async v => { if (!v.exists()) return; let o; try { o = await unz(v.data().z); } catch (_) { return; }
    vS = Math.max(vS, v.data().s || 0); const g = mine(o); ST = o; if (g === sig && ver) { L.forEach(f => f.quiet && f()); return; } sig = g; ver++; first(); L.forEach(f => f()); }, e => { console.error(e); const b = document.getElementById('boot'); if (b) b.innerHTML = '<p>Không đọc được dữ liệu đơn hàng (' + (e.code || e.message) + '). Tải lại trang; vẫn lỗi thì nhắn anh Thịnh.</p>'; });
  A.onAuthStateChanged(auth, x => { if (!x) toLogin(); });
  const waitVer = (v0, ms) => new Promise(r => { if (ver !== v0) return r(); const t = setTimeout(done, ms); const f = () => done(); function done() { clearTimeout(t); L = L.filter(x => x !== f); r(); } L.push(f); });
  const waitS = (s, ms) => new Promise(r => { if (vS >= s) return r(); const t = setTimeout(done, ms); const f = () => { if (vS >= s) done(); }; f.quiet = 1; function done() { clearTimeout(t); L = L.filter(x => x !== f); r(); } L.push(f); });
  function act(b) {
    const vs = ver;
    const id = u.uid + '_' + String(b.rid || (Date.now().toString(36) + Math.random().toString(36).slice(2, 8))).replace(/[^\w-]/g, '').slice(0, 24);
    return new Promise((ok, no) => {
      /* 10/12 · nghe kết quả NGAY khi gửi (trước đây gửi xong mới nghe → chậm thêm 1 vòng mạng); chờ đúng bản dữ liệu chứa thay đổi (vs) */
      let done = false; const to = setTimeout(() => { if (done) return; done = true; off(); no(new Error('Máy chủ chưa phản hồi. Kiểm tra mạng rồi thử lại')); }, 25000);
      const off = F.onSnapshot(F.doc(db, 'res', id), d => { if (!d.exists() || done) return; done = true; clearTimeout(to); off(); const r = d.data().r || {};
          if (r.err) return no(new Error(r.err)); if (r.quiet || ['users', 'reset', 'passDone'].includes(b.type)) return ok(r);
          if (r.vs != null) { if (vS >= r.vs) return ok(r); waitS(r.vs, 4000).then(() => ok(r)); return; }
          waitVer(vs, 4000).then(() => ok(r)); }, e => { if (done) return; done = true; clearTimeout(to); no(e); });
      F.setDoc(F.doc(db, 'acts', id), { uid: u.uid, b, t: F.serverTimestamp() }).catch(e => { if (done) return; done = true; clearTimeout(to); off(); no(new Error('Không gửi được: ' + e.code)); });
    });
  }
  return {
    me,
    state: async () => { await ready; return JSON.parse(JSON.stringify(ST)); },
    outlets: async () => { const d = await F.getDoc(F.doc(db, 'meta', 'outlets')); return d.exists() ? unz(d.data().z) : []; },
    act,
    onChange: f => L.push(f),
    logout: async () => { try { indexedDB.deleteDatabase('mnhq-fb'); } catch (_) {} await A.signOut(auth); location.replace(LOGIN); },
    pass: async (o, n) => {
      try { await A.reauthenticateWithCredential(auth.currentUser, A.EmailAuthProvider.credential(auth.currentUser.email, o || '')); } catch (_) { throw new Error('Mật khẩu hiện tại chưa đúng'); }
      try { await A.updatePassword(auth.currentUser, n); } catch (e) { throw new Error(e.code === 'auth/weak-password' ? 'Mật khẩu yếu, đặt ít nhất 8 ký tự' : 'Không đổi được: ' + e.code); }
      await act({ type: 'passDone' }); me.must = false; return { ok: true };
    },
    users: async () => (await act({ type: 'users' })).list,
    reset: u2 => act({ type: 'reset', u: u2 })
  };
}

/* đăng nhập (login.html) */
export async function login(u, p) {
  if (!isFB) {
    const r = await fetch('api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ u, p }) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.err || 'Sai tài khoản hoặc mật khẩu'); return;
  }
  const [{ initializeApp }, A, { CFG, EMAIL }] = await Promise.all([import('../fbsdk/firebase-app.js'), import('../fbsdk/firebase-auth.js'), import('../cfg.js')]);
  const auth = A.getAuth(initializeApp(CFG, 'mnhq'));
  try { await A.signInWithEmailAndPassword(auth, EMAIL(u), p); }
  catch (x) { throw new Error(x.code === 'auth/too-many-requests' ? 'Sai nhiều lần, thử lại sau ít phút' : x.code === 'auth/network-request-failed' ? 'Mất kết nối, thử lại' : 'Sai tài khoản hoặc mật khẩu'); }
}
