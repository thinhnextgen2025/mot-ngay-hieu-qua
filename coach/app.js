/* English Coach · giao diện (vanilla JS). Đường dẫn tương đối dưới /coach/. */
'use strict';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const main = () => $('#main');
let S = null;   // state từ máy chủ
let leaveHook = null;   // dọn dẹp khi rời trang (tắt mic…)

/* Hai chế độ: VPS (HTTP + WS qua máy chủ) và Firebase (laptop công ty: github.io + Firestore, nói thẳng với Gemini bằng vé 1 lần). */
const FBM = /github\.io$/.test(location.hostname) || /[?&]fb=1/.test(location.search);
const FB_EMAIL = 'coach@coach.invalid';
let fb = null;
async function fbInit() {
  if (fb) return fb;
  const base = new URL('../', location.href).href;
  const [A, U, F, C] = await Promise.all(['fbsdk/firebase-app.js', 'fbsdk/firebase-auth.js', 'fbsdk/firebase-firestore.js', 'cfg.js'].map(f => import(base + f)));
  const app = A.initializeApp(C.CFG, 'coach');   // app có tên: không lẫn phiên đăng nhập với MNHQ/TG3 cùng tên miền
  fb = { U, F, auth: U.getAuth(app), db: F.getFirestore(app) };
  fb.user = await new Promise(ok => { const un = U.onAuthStateChanged(fb.auth, u => { un(); ok(u); }); });
  return fb;
}
const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => x.toString(16).padStart(2, '0')).join('');
async function sha256hex(s) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(x => x.toString(16).padStart(2, '0')).join(''); }
async function fbApi(p, b) {
  const { F, db } = await fbInit();
  if (!fb.auth.currentUser) { showLogin(); throw new Error('Chưa đăng nhập'); }
  const uid = fb.auth.currentUser.uid, id = uid + '_' + hex(16);
  await F.setDoc(F.doc(db, 'c_acts', id), { uid, p, b: JSON.stringify(b || {}), t: F.serverTimestamp() });
  return await new Promise((ok, no) => {
    const to = setTimeout(() => { un(); no(new Error('Coach chưa trả lời. Máy chủ có thể đang khởi động lại, anh thử lại sau ít phút.')); }, 180e3);
    const un = F.onSnapshot(F.doc(db, 'c_res', id), s => {
      if (!s.exists()) return;
      un(); clearTimeout(to); const d = s.data();
      d.ok ? ok(JSON.parse(d.j)) : no(new Error(d.err || 'Lỗi'));
    }, e => { clearTimeout(to); no(new Error('Không đọc được kết quả: ' + e.message)); });
  });
}
const audioCache = new Map();
async function audioSrc(id, n) {   // VPS: đường dẫn file · Firebase: ghép các mảnh base64 thành Blob
  if (!FBM) return 'audio/' + id;
  if (audioCache.has(id)) return audioCache.get(id);
  const { F, db } = await fbInit(), base = id.replace('.wav', '');
  const parts = await Promise.all([...Array(n || 1).keys()].map(i => F.getDoc(F.doc(db, 'c_audio', base + '_' + i))));
  if (parts.some(x => !x.exists())) throw new Error('Thiếu dữ liệu âm thanh, anh tạo lại bài');
  const url = URL.createObjectURL(new Blob([b64ToBytes(parts.map(x => x.data().d).join(''))], { type: 'audio/wav' }));
  audioCache.set(id, url); return url;
}
async function api(p, b) {
  if (FBM) { if (p === 'login') return fbLogin(b.pw); if (p === 'logout') { await fbInit(); await fb.U.signOut(fb.auth); return { ok: true }; } return fbApi(p, b); }
  const r = await fetch('api/' + p, b === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  if (r.status === 401 && p !== 'login') { showLogin(); throw new Error('Chưa đăng nhập'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.message || ('Lỗi ' + r.status));
  return j;
}
async function fbLogin(pw) {
  await fbInit();
  try { await fb.U.signInWithEmailAndPassword(fb.auth, FB_EMAIL, await sha256hex('coach:' + pw)); }
  catch (e) { throw new Error(/invalid|wrong|password|credential/i.test(e.code || e.message) ? 'Sai mật khẩu' : /too-many/.test(e.code || '') ? 'Sai nhiều lần, thử lại sau' : 'Không đăng nhập được: ' + (e.code || e.message)); }
  return { ok: true };
}
function toast(t, ms = 2600) { const e = $('#toast'); e.textContent = t; e.classList.remove('hide'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.add('hide'), ms); }
function pop(html) { const p = $('#pop'); p.innerHTML = '<div class="card">' + html + '</div>'; p.classList.remove('hide'); p.onclick = e => { if (e.target === p || e.target.closest('[data-close]')) p.classList.add('hide'); }; return p; }
function loading(t) { main().innerHTML = `<div class="loading"><span class="spin"></span> ${esc(t)}</div>`; }
function errBox(e, retry) { main().innerHTML = `<div class="card"><p class="err">${esc(e.message || e)}</p><button class="btn" id="rt">Thử lại</button></div>`; $('#rt').onclick = retry; }
function speakWord(t) {   // đọc nhanh 1 từ bằng giọng của máy (miễn phí, tức thì)
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'en-US'; u.rate = 0.85; speechSynthesis.speak(u); } catch (_) {}
}
let ttsAudio = null;
const ttsCache = new Map();
async function speakAI(t, btn) {   // đọc câu bằng giọng AI (tự nhiên hơn). Đã có file thì phát ngay trong lần chạm (Safari cần vậy).
  ttsAudio && ttsAudio.pause();
  if (ttsCache.has(t)) { ttsAudio = ttsCache.get(t); ttsAudio.currentTime = 0; return ttsAudio.play().catch(() => speakWord(t)); }
  try {
    if (btn) btn.innerHTML = '<span class="spin"></span>';
    const r = await api('tts', { text: t }); const au = new Audio(await audioSrc(r.audio, r.audioN)); au.preload = 'auto'; ttsCache.set(t, au); ttsAudio = au;
    await au.play().catch(() => toast('Đã tải giọng đọc, anh chạm 🔊 lần nữa để nghe'));
  } catch (e) { speakWord(t); } finally { if (btn) btn.textContent = '🔊'; }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-say]'); if (b) { e.preventDefault(); speakAI(b.dataset.say, b); }
  const w = e.target.closest('[data-sayw]'); if (w) { e.preventDefault(); speakWord(w.dataset.sayw); }
});
const fmtD = iso => { const d = new Date(iso); return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }); };
const SKILL = { speaking: ['🎙️', 'Nói'], listening: ['🎧', 'Nghe'], reading: ['📖', 'Đọc'], writing: ['✍️', 'Viết'], vocab: ['🗂️', 'Sổ từ'] };

/* ---------------- đăng nhập + điều hướng ---------------- */
function showLogin() { $('#app').classList.add('hide'); $('#login').classList.remove('hide'); setTimeout(() => $('#pw').focus(), 50); }
$('#lf').onsubmit = async e => {
  e.preventDefault(); $('#lerr').textContent = '';
  try { await api('login', { pw: $('#pw').value }); $('#pw').value = ''; boot(); } catch (er) { $('#lerr').textContent = er.message; }
};
const VIEWS = {};
async function go(v, arg) {
  if (leaveHook) { try { leaveHook(); } catch (_) {} leaveHook = null; }
  $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.v === v));
  if (location.hash.slice(1) !== v) history.replaceState(null, '', '#' + v);
  main().scrollTop = 0;
  await (VIEWS[v] || VIEWS.home)(arg);
}
$$('#nav a').forEach(a => a.onclick = () => go(a.dataset.v));
async function boot() {
  if (FBM) { try { await fbInit(); } catch (e) { $('#login').classList.remove('hide'); $('#lerr').textContent = 'Không tải được Firebase: ' + e.message; return; } if (!fb.auth.currentUser) return showLogin(); }
  try { S = await api('state'); } catch (e) { if (FBM && fb.auth.currentUser) { $('#login').classList.remove('hide'); $('#lerr').textContent = e.message; } return; }
  $('#login').classList.add('hide'); $('#app').classList.remove('hide');
  go(location.hash.slice(1) || 'home');
}
async function refresh() { try { S = await api('state'); } catch (_) {} }

/* ---------------- Hôm nay ---------------- */
VIEWS.home = async () => {
  await refresh();
  const d = S.todayDone || {}, dow = new Date().getDay();
  const modeToday = ['free', 'work', 'ielts_coach', 'present', 'interview', 'pron', 'ielts'][dow];
  const ML = { free: 'Trò chuyện tự do', work: 'Tình huống công việc', ielts_coach: 'IELTS Speaking (có sửa)', present: 'Luyện thuyết trình', interview: 'Phỏng vấn', pron: 'Phát âm', ielts: 'Thi thử IELTS Speaking' };
  const plan = [
    S.dueVocab ? { ic: '🗂️', t: `Ôn ${S.dueVocab} từ đến hạn`, s: '3 phút · Nhớ lâu nhờ ôn đúng lúc', done: d.vocab >= 1, go: ['vocab', 'review'] } : null,
    { ic: '🎙️', t: `Nói 10 phút: ${ML[modeToday]}`, s: 'Kỹ năng quan trọng nhất · nói càng nhiều càng tốt', done: (d.speaking || 0) >= 8, go: ['speak', modeToday] },
    dow % 2 ? { ic: '🎧', t: 'Một bài nghe', s: '8 phút · Hội thoại công việc hoặc IELTS', done: !!d.listening, go: ['listen'] }
            : { ic: '📖', t: 'Một bài đọc', s: '10 phút · Chạm vào từ lạ để tra', done: !!d.reading, go: ['read'] },
    [1, 3, 5].includes(dow) ? { ic: '✍️', t: dow === 5 ? 'Viết IELTS Task 2 (hoặc Task 1)' : 'Viết 1 email công việc', s: 'Coach chấm và sửa từng lỗi', done: !!d.writing, go: ['write'] } : null,
  ].filter(Boolean);
  const top = (S.profile.errors || [])[0];
  main().innerHTML = `
    <h1>Chào anh Thịnh 👋</h1><p class="muted">Hôm nay ${new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' })} · Trình độ: ${esc(S.profile.level)} · Mục tiêu: ${esc(S.profile.target)}</p>
    <div class="grid g4" style="margin:16px 0">
      <div class="card stat"><b>${S.streak}</b><span class="muted">ngày liên tiếp</span></div>
      <div class="card stat"><b>${S.speakMinWeek}</b><span class="muted">phút nói tuần này</span></div>
      <div class="card stat"><b>${S.vocabTotal}</b><span class="muted">từ trong sổ</span></div>
      <div class="card stat"><b>${S.sessions.length}</b><span class="muted">buổi đã học</span></div>
    </div>
    <h2>Kế hoạch hôm nay (~25 phút)</h2>
    <div class="grid g2">${plan.map((p, i) => `<div class="card plan ${p.done ? 'done' : ''}" data-i="${i}"><div class="ic">${p.ic}</div><div><b>${esc(p.t)}</b><div class="muted small">${esc(p.s)}</div></div><div class="ck">${p.done ? '✓' : '›'}</div></div>`).join('')}</div>
    ${top ? `<div class="card tint" style="margin-top:16px"><h3>🎯 Lỗi anh hay gặp nhất</h3><b>${esc(top.error)}</b>${top.fix ? ` → <span style="color:var(--g)">${esc(top.fix)}</span>` : ''} <span class="muted small">(${esc(top.n)} lần)</span></div>` : ''}
    <div class="card" style="margin-top:16px"><h3>Học thế nào cho nhanh lên trình?</h3>
      <ul class="muted" style="margin:0;padding-left:20px">
        <li>Mỗi ngày một chút (20–30 phút) tốt hơn 3 tiếng cuối tuần. Giữ chuỗi ngày.</li>
        <li>Nói nhiều nhất có thể. Sai không sao, Coach sửa mỗi lượt 1 lỗi quan trọng nhất.</li>
        <li>Bí thì nói tiếng Việt, Coach sẽ chỉ câu tiếng Anh rồi cho anh nói lại.</li>
        <li>Từ mới được tự đưa vào Sổ từ, ôn đúng hạn là nhớ lâu.</li>
      </ul></div>`;
  $$('.plan').forEach(el => el.onclick = () => { const p = plan[+el.dataset.i]; go(p.go[0], p.go[1]); });
};

/* ---------------- Nói (Gemini Live) ---------------- */
const MODES = [
  ['free', 'Trò chuyện tự do', 'Chuyện hằng ngày, công việc, sở thích', ['Một ngày làm việc của tôi', 'Cuối tuần', 'Quê tôi ở miền Tây', 'Món ăn Việt Nam']],
  ['work', 'Tình huống công việc', 'Coach đóng vai, anh xử lý', ['Gọi NPP nhắc đơn hàng tuần này', 'Báo cáo sếp: tháng này thiếu target', 'Thuyết phục chủ quán chạy chương trình trưng bày', 'Họp team sales đầu tuần', 'Xin sếp nước ngoài hỗ trợ ngân sách khuyến mãi', 'Small talk với đồng nghiệp nước ngoài']],
  ['present', 'Luyện thuyết trình', 'Trình bày, Coach hỏi vặn như sếp', ['Kết quả bán hàng tháng của team', 'Đề xuất 1 chương trình khuyến mãi', 'Giới thiệu bản thân & hành trình MT', 'Bài học lớn nhất ở vị trí Sales Sup']],
  ['interview', 'Phỏng vấn', 'Luyện phỏng vấn vị trí Trade', ['Trade Marketing Executive', 'Trade Marketing Manager', 'Phỏng vấn chuyển vị trí nội bộ', 'Câu hỏi hành vi (STAR)']],
  ['ielts_coach', 'IELTS Speaking (có sửa)', 'Luyện từng câu, có câu mẫu band 6.5', ['Part 1', 'Part 2', 'Part 3', 'Cả 3 part']],
  ['ielts', 'Thi thử IELTS Speaking', 'Như thi thật, chấm điểm cuối buổi', ['Full test (11–14 phút)']],
  ['pron', 'Phát âm', 'Đọc theo, Coach sửa âm cuối, trọng âm', ['Âm cuối -s, -ed, -t', 'Trọng âm từ', 'Câu dùng trong công việc', 'Số liệu & phần trăm']],
];
const VOICES = [['Aoede', 'Nữ, ấm'], ['Kore', 'Nữ, rõ'], ['Puck', 'Nam, vui'], ['Charon', 'Nam, trầm']];
VIEWS.speak = async preset => {
  const st = JSON.parse(localStorage.ec_speak || '{}');
  let mode = typeof preset === 'string' ? preset : st.mode || 'free', sub = '', voice = st.voice || 'Aoede', ptt = !!st.ptt;
  const draw = () => {
    const m = MODES.find(x => x[0] === mode);
    main().innerHTML = `<h1>🎙️ Nói với Coach</h1><p class="muted">Chọn kiểu buổi học, chọn tình huống (hoặc tự gõ), rồi bấm Bắt đầu. Anh cứ nói tự nhiên như gọi điện.</p>
      <div class="modes" style="margin:14px 0">${MODES.map(x => `<div class="mode ${x[0] === mode ? 'on' : ''}" data-m="${x[0]}"><b>${x[1]}</b><span class="muted">${x[2]}</span></div>`).join('')}</div>
      <div class="card">
        <h3>Tình huống / chủ đề</h3>
        <div>${m[3].map(s => `<span class="chip ${s === sub ? 'on' : ''}" data-s="${esc(s)}">${esc(s)}</span>`).join('')}</div>
        <input type="text" id="sub" placeholder="Hoặc gõ tình huống anh muốn tập (tiếng Việt hay tiếng Anh đều được)" value="${esc(sub)}">
        <div class="grid g2" style="margin-top:14px">
          <div><h3>Giọng Coach</h3>${VOICES.map(v => `<span class="chip ${v[0] === voice ? 'on' : ''}" data-v="${v[0]}">${v[0]} · ${v[1]}</span>`).join('')}</div>
          <div><h3>Cách nói</h3>
            <span class="chip ${!ptt ? 'on' : ''}" data-p="0">Rảnh tay (nói tự nhiên)</span><span class="chip ${ptt ? 'on' : ''}" data-p="1">Nhấn giữ để nói</span>
            <div class="muted small">Dùng loa ngoài mà Coach hay bị ngắt lời thì chọn “Nhấn giữ”, hoặc đeo tai nghe.</div></div>
        </div>
        <p class="note" style="margin:14px 0 10px">🔒 Đây là AI miễn phí của Google, nội dung có thể được Google xem để cải thiện dịch vụ. Khi tập tình huống công việc, anh dùng tên và số liệu giả, đừng nói số liệu thật của công ty.</p>
        <button class="btn primary big" id="go">▶ Bắt đầu</button>
      </div>
      <h2 style="margin-top:22px">Các buổi nói gần đây</h2><div class="list card" id="hist"></div>`;
    $$('[data-m]').forEach(e => e.onclick = () => { mode = e.dataset.m; sub = ''; draw(); });
    $$('[data-s]').forEach(e => e.onclick = () => { sub = e.dataset.s; draw(); });
    $$('[data-v]', main()).forEach(e => e.onclick = () => { voice = e.dataset.v; draw(); });
    $$('[data-p]').forEach(e => e.onclick = () => { ptt = e.dataset.p === '1'; draw(); });
    $('#sub').oninput = e => { sub = e.target.value; };
    $('#go').onclick = () => { localStorage.ec_speak = JSON.stringify({ mode, voice, ptt }); call({ mode, sub: $('#sub').value.trim(), voice, ptt }); };
    histList($('#hist'), 'speaking');
  };
  draw();
};
function histList(el, skill) {
  const ss = S.sessions.filter(s => !skill || s.skill === skill).slice(-15).reverse();
  el.innerHTML = ss.length ? ss.map(s => `<div class="it" data-id="${s.id}"><span>${SKILL[s.skill][0]}</span><div class="grow"><b>${esc(s.title || s.mode)}</b><div class="muted small">${fmtD(s.ts)} · ${esc(s.minutes || 0)} phút</div></div>${s.band ? `<span class="tag">Band ~${esc(s.band)}</span>` : ''}${s.score ? `<span class="tag blue">${esc(s.score)}</span>` : ''}</div>`).join('')
    : '<p class="muted" style="margin:0">Chưa có buổi nào.</p>';
  $$('.it', el).forEach(it => it.onclick = async () => { const s = await api('session', { id: it.dataset.id }); showSession(s); });
}
function showSession(s) {
  if (s.skill === 'speaking') return renderSpeakReport(s, true);
  if (s.skill === 'writing') return renderWriteResult(s, true);
  pop(`<h3>${esc(s.title)}</h3><p>${fmtD(s.ts)} · ${esc(s.minutes)} phút · Kết quả: <b>${esc(s.score || '')}</b></p><button class="btn" data-close>Đóng</button>`);
}

/* audio helpers */
function b64ToBytes(b) { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
function bytesToB64(buf) { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }

async function call(opt) {
  // 1) Tạo AudioContext ngay trong lần chạm (Safari/iOS chỉ cho phát âm thanh khi có thao tác người dùng)
  const AC = window.AudioContext || window.webkitAudioContext;
  const out = new AC(); out.resume();
  const gate = () => { try { node && node.port.postMessage({ on: !muted && (!opt.ptt || held) }); } catch (_) {} };
  const vis = () => { if (document.visibilityState !== 'visible' || closed) return; out.resume(); inCtx && inCtx.resume(); setTimeout(() => { const b = $('#unlock'); if (b) b.style.display = out.state === 'running' ? 'none' : ''; }, 400); };
  document.addEventListener('visibilitychange', vis);
  let ready = false, inCtx = null, stream = null, node = null, ws = null, closed = false, playing = new Set(), nextT = 0, muted = false, held = false, t0 = Date.now(), timerI = null, gotReport = false;
  const cleanup = () => {
    closed = true; clearInterval(timerI);
    try { stream && stream.getTracks().forEach(t => t.stop()); } catch (_) {}
    try { inCtx && inCtx.close(); } catch (_) {}
    document.removeEventListener('visibilitychange', vis);
    try { out.close(); } catch (_) {}
    try { ws && ws.readyState < 2 && ws.close(); } catch (_) {}
    window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku);
  };
  leaveHook = () => { if (ws && ws.readyState === 1 && !gotReport) ws.send(JSON.stringify({ t: 'end' })); cleanup(); };

  const title = (MODES.find(m => m[0] === opt.mode) || [])[1];
  const hideSub = opt.mode === 'ielts';
  main().innerHTML = `<div class="call">
    <div class="side card tint">
      <div class="orb wait" id="orb">🎧</div>
      <div class="status" id="st">Đang kết nối…</div>
      <div class="timer" id="tm">00:00</div>
      <div class="muted small" style="text-align:center">${esc(title)}${opt.sub ? '<br>' + esc(opt.sub) : ''}</div>
      ${opt.ptt ? '<button class="ptt" id="ptt">Nhấn giữ để nói<br><span class="small">(hoặc giữ phím Space)</span></button>' : '<button class="btn" id="mute">🎙️ Tắt mic</button>'}
      <button class="btn" id="unlock" style="display:none">🔈 Bật lại âm thanh</button>
      <div class="grow"></div>
      <button class="btn danger big" id="end" style="width:100%">Kết thúc &amp; chấm điểm</button>
    </div>
    <div class="callwrap">
      <div class="row"><b class="grow">Phụ đề</b><label class="small muted"><input type="checkbox" id="blur" ${hideSub ? 'checked' : ''}> Che phụ đề (luyện nghe)</label></div>
      <div class="chat ${hideSub ? 'blur' : ''}" id="chat"></div>
      <form class="row" id="tf"><input type="text" id="ti" class="grow" placeholder="Gõ chữ nếu không tiện nói (VD: How do I say 'chốt đơn'?)" autocomplete="off"><button class="btn">Gửi</button></form>
    </div></div>`;
  const st = $('#st'), orb = $('#orb'), chat = $('#chat');
  const setSt = (t, cls, ic) => { st.textContent = t; orb.className = 'orb ' + (cls || ''); if (ic) orb.textContent = ic; };
  const tmEl = $('#tm');
  timerI = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); tmEl.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }, 500);
  $('#blur').onchange = e => chat.classList.toggle('blur', e.target.checked);
  let last = null;
  const add = (who, txt) => {
    if (last && last.who === who) last.el.textContent += txt;
    else { const el = document.createElement('div'); el.className = 'msg ' + who; el.textContent = txt.trimStart(); chat.appendChild(el); last = { who, el }; }
    chat.scrollTop = chat.scrollHeight;
  };

  // 2) Mic
  try {
    const st0 = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    if (closed) { st0.getTracks().forEach(t => t.stop()); return; }   // anh đã rời màn hình trong lúc chờ quyền mic
    stream = st0;
    inCtx = new AC();
    await inCtx.audioWorklet.addModule('mic-worklet.js');
    if (closed) { cleanup(); return; }
    const src = inCtx.createMediaStreamSource(stream);
    node = new AudioWorkletNode(inCtx, 'mic-proc');
    src.connect(node);
    node.port.onmessage = e => {
      const lv = e.data.level;
      if (ws && ws.readyState === 1 && ready && ws.bufferedAmount < 256e3) ws.send(JSON.stringify({ t: 'audio', d: bytesToB64(e.data.pcm) }));   // mạng nghẽn thì bỏ gói cũ
      if (lv > 0.08 && !playing.size) { orb.className = 'orb you'; orb.style.transform = `scale(${1 + Math.min(lv, 0.6) * 0.25})`; }
      else orb.style.transform = '';
    };
    gate();
  } catch (e) {
    try { stream && stream.getTracks().forEach(t => t.stop()); } catch (_) {}
    stream = null;
    if (closed) return;
    setSt('Không mở được micro. Anh cho phép trình duyệt dùng micro, hoặc gõ chữ ở khung bên phải.', 'wait', '🚫');
  }

  // 3) Kết nối Coach
  if (closed) return;
  ws = FBM ? new DirectLive() : new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + location.pathname.replace(/[^/]*$/, '') + 'ws');
  ws.onopen = () => ws.send(JSON.stringify({ t: 'start', mode: opt.mode, sub: opt.sub, voice: opt.voice }));
  const stopAll = () => { for (const s of playing) { try { s.stop(); } catch (_) {} } playing.clear(); nextT = 0; };
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.t === 'ready') { ready = true; setSt(m.resumed ? 'Đã nối lại, anh nói tiếp nhé' : 'Coach đang chào anh…', 'coach', '🙂'); }
    else if (m.t === 'audio') {
      if (out.state !== 'running') { out.resume(); const ub = $('#unlock'); if (ub) ub.style.display = ''; }
      const u8 = b64ToBytes(m.d), i16 = new Int16Array(u8.buffer, u8.byteOffset, u8.length >> 1), f = new Float32Array(i16.length);
      for (let i = 0; i < i16.length; i++) f[i] = i16[i] / 32768;
      const buf = out.createBuffer(1, f.length, 24000); buf.copyToChannel(f, 0);
      const s = out.createBufferSource(); s.buffer = buf; s.connect(out.destination);
      const t = Math.max(out.currentTime + 0.05, nextT); s.start(t); nextT = t + buf.duration;
      playing.add(s); s.onended = () => { playing.delete(s); if (!playing.size && !closed) setSt(opt.ptt ? 'Đến lượt anh, nhấn giữ để nói' : 'Đến lượt anh, cứ nói tự nhiên', 'you', '🎤'); };
      setSt('Coach đang nói…', 'coach', '🙂');
    }
    else if (m.t === 'interrupted') stopAll();
    else if (m.t === 'you' || m.t === 'coach') add(m.t, m.d);
    else if (m.t === 'turn') last = null;
    else if (m.t === 'reconnecting') { ready = false; setSt('Đang nối lại…', 'wait', '⏳'); }
    else if (m.t === 'error') { setSt(m.d, 'wait', '⚠️'); }
    else if (m.t === 'report') { gotReport = true; cleanup(); leaveHook = null; refresh(); renderSpeakReport(m.s); }
  };
  let ending = false;
  const waitFail = msg => { if (gotReport) return; cleanup(); leaveHook = null; main().innerHTML = `<div class="card"><p>${esc(msg)}</p><button class="btn primary" id="gh">Xem lịch sử buổi nói</button></div>`; $('#gh').onclick = () => go('speak'); };
  ws.onclose = () => {
    if (gotReport) return;
    if (ending) return waitFail('Mất kết nối trong lúc chấm. Buổi học vẫn được lưu trên máy chủ, anh xem trong lịch sử sau ít phút.');
    if (!closed) setSt('Mất kết nối. Bấm “Kết thúc” để lưu, hoặc vào lại.', 'wait', '⚠️');
  };

  $('#end').onclick = () => {
    if (!ws || ws.readyState !== 1) { cleanup(); leaveHook = null; return go('speak'); }
    stopAll(); muted = true; held = false; gate(); clearInterval(timerI); ending = true; ws.send(JSON.stringify({ t: 'end' }));
    setTimeout(() => waitFail('Chấm lâu quá. Anh xem trong lịch sử sau ít phút; nếu chưa có thì buổi này chưa lưu được.'), 190e3);
    try { stream && stream.getTracks().forEach(t => t.stop()); } catch (_) {}
    main().innerHTML = '<div class="loading"><span class="spin"></span> Coach đang chấm buổi nói của anh… (khoảng 15–30 giây)</div>';
  };
  $('#unlock').onclick = async () => { try { await out.resume(); inCtx && await inCtx.resume(); } catch (_) {} $('#unlock').style.display = out.state === 'running' ? 'none' : ''; };
  $('#tf').onsubmit = e => { e.preventDefault(); const v = $('#ti').value.trim(); if (!v || !ws || ws.readyState !== 1) return; stopAll(); ws.send(JSON.stringify({ t: 'text', d: v })); add('you', v); last = null; $('#ti').value = ''; };
  const pressOn = () => { if (held) return; held = true; gate(); stopAll(); $('#ptt') && $('#ptt').classList.add('down'); };
  const pressOff = () => { if (!held) return; held = false; gate(); $('#ptt') && $('#ptt').classList.remove('down'); if (ws && ws.readyState === 1) ws.send(JSON.stringify({ t: 'mute' })); };
  const kd = e => { if (opt.ptt && e.code === 'Space' && document.activeElement.tagName !== 'INPUT') { e.preventDefault(); pressOn(); } };
  const ku = e => { if (opt.ptt && e.code === 'Space') pressOff(); };
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
  if (opt.ptt) { const b = $('#ptt'); b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); pressOn(); }; b.onpointerup = b.onpointercancel = pressOff; }
  else $('#mute').onclick = () => { muted = !muted; gate(); $('#mute').textContent = muted ? '🔇 Bật mic' : '🎙️ Tắt mic'; if (muted && ws.readyState === 1) ws.send(JSON.stringify({ t: 'mute' })); };
}

/* Bản Firebase: nói thẳng với Gemini Live. Giả lập đúng giao thức tin nhắn của WS máy chủ để call() dùng chung. */
class DirectLive {
  constructor() {
    this.readyState = 0; this.onmessage = this.onclose = this.onopen = null;
    this.turns = []; this.cur = null; this.mi = 0; this.handle = null; this.ended = false; this.reconn = 0; this.g = null; this.gready = false;
    setTimeout(() => { this.readyState = 1; this.onopen && this.onopen(); }, 0);
  }
  get bufferedAmount() { return this.g ? this.g.bufferedAmount : 0; }
  emit(o) { if (this.onmessage) this.onmessage({ data: JSON.stringify(o) }); }
  push(who, txt) {
    if (!txt || this.ended) return;
    if (this.cur && this.cur.who === who) this.cur.text += txt; else { this.cur = { who, text: txt }; this.turns.push(this.cur); }
    this.emit({ t: who, d: txt });
  }
  gsend(o) { if (this.g && this.g.readyState === 1 && this.gready) this.g.send(JSON.stringify(o)); }
  send(s) {
    const m = JSON.parse(s);
    if (m.t === 'start' && !this.cfg) { this.cfg = { mode: m.mode, sub: m.sub, voice: m.voice }; this.t0 = Date.now(); this.open(false); }
    else if (m.t === 'audio') this.gsend({ realtimeInput: { audio: { data: m.d, mimeType: 'audio/pcm;rate=16000' } } });
    else if (m.t === 'text') { if (!this.gready || this.ended) return; this.gsend({ realtimeInput: { text: m.d } }); this.turns.push({ who: 'you', text: ' ' + m.d }); this.cur = null; }
    else if (m.t === 'mute') this.gsend({ realtimeInput: { audioStreamEnd: true } });
    else if (m.t === 'end') this.finish();
  }
  async open(resume) {
    let t;
    try { t = await api('live-token', Object.assign({}, this.cfg, { mi: this.mi, handle: resume ? this.handle : null })); }
    catch (e) {
      if (!/quá nhiều/.test(e.message) && this.mi < 3 && (this.tokFail = (this.tokFail || 0) + 1) <= 3) { this.mi++; return this.open(resume); }
      return this.emit({ t: 'error', d: 'Không mở được buổi nói: ' + e.message });
    }
    if (this.ended || this.readyState === 3) return;
    const g = new WebSocket('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=' + encodeURIComponent(t.token));
    g.binaryType = 'arraybuffer'; this.g = g; this.gready = false; let ok = false;
    const dec = new TextDecoder();
    g.onopen = () => g.send(JSON.stringify({ setup: { model: 'models/' + t.model } }));   // cấu hình thật đã khoá trong vé
    g.onmessage = e => {
      if (this.g !== g || this.ended) return;
      let m; try { m = JSON.parse(typeof e.data === 'string' ? e.data : dec.decode(e.data)); } catch (_) { return; }
      if (m.setupComplete) {
        ok = true; this.gready = true; this.emit({ t: 'ready', model: t.model, resumed: !!(resume && this.handle) });
        if (!resume && t.kickoff) this.gsend({ realtimeInput: { text: t.kickoff } });
        return;
      }
      if (m.sessionResumptionUpdate && m.sessionResumptionUpdate.resumable && m.sessionResumptionUpdate.newHandle) this.handle = m.sessionResumptionUpdate.newHandle;
      if (m.goAway) return this.reconnect();
      const sc = m.serverContent; if (!sc) return;
      if (sc.inputTranscription && sc.inputTranscription.text) this.push('you', sc.inputTranscription.text);
      if (sc.outputTranscription && sc.outputTranscription.text) this.push('coach', sc.outputTranscription.text);
      for (const p of (sc.modelTurn && sc.modelTurn.parts) || []) if (p.inlineData && p.inlineData.data) this.emit({ t: 'audio', d: p.inlineData.data });
      if (sc.interrupted) this.emit({ t: 'interrupted' });
      if (sc.turnComplete) { this.cur = null; this.emit({ t: 'turn' }); }
    };
    g.onclose = e => {
      if (this.g !== g || this.ended || this.readyState === 3) return;
      if (!ok && !t.last) { this.mi++; return this.open(false); }   // model này lỗi → model sau
      if (ok && this.handle && this.reconn < 6) return this.reconnect();
      this.emit({ t: 'error', d: 'Mất kết nối với Coach (' + e.code + (e.reason ? ' ' + e.reason.slice(0, 100) : '') + ')' + (ok ? '' : '. Có thể mạng công ty chặn kết nối giọng nói.') });
    };
  }
  reconnect() { if (this.ended) return; this.reconn++; this.emit({ t: 'reconnecting' }); const o = this.g; this.g = null; this.gready = false; try { o && o.close(); } catch (_) {} this.open(!!this.handle); }
  async finish() {
    if (this.ended || !this.cfg) return; this.ended = true;
    try { this.g && this.g.close(); } catch (_) {}
    const turns = this.turns.map(x => ({ who: x.who, text: x.text }));
    while (turns.length > 2 && new TextEncoder().encode(JSON.stringify(turns)).length > 52000) turns.shift();   // giới hạn 60 KB của Firestore
    const minutes = +((Date.now() - this.t0) / 60e3).toFixed(1);
    try { const s = await api('speak-report', { mode: this.cfg.mode, sub: this.cfg.sub, turns, minutes }); this.emit({ t: 'report', s }); }
    catch (e) { this.emit({ t: 'error', d: 'Chưa lưu được buổi nói: ' + e.message }); }
  }
  close() { if (!this.ended && this.cfg) this.finish(); this.onmessage = null; this.readyState = 3; }
}

function bandsHtml(b, keys) {
  if (!b) return '';
  return `<div class="bands">${keys.map(([k, l]) => b[k] == null ? '' : `<div class="band ${k === 'overall' ? 'all' : ''}"><b>${esc(b[k])}</b>${l}</div>`).join('')}</div>`;
}
function renderSpeakReport(s, fromHist) {
  const r = s.report || {};
  const turns = (s.turns || []).map(t => `<div class="msg ${t.who}">${esc(t.text.trim())}</div>`).join('');
  main().innerHTML = `<div class="row"><h1 class="grow">Kết quả buổi nói</h1><button class="btn" id="back">‹ ${fromHist ? 'Quay lại' : 'Học tiếp'}</button></div>
    <p class="muted">${esc(s.title)} · ${esc(s.minutes)} phút · ${fmtD(s.ts)}</p>
    ${r.error ? `<div class="card"><p>${esc(r.error)}</p></div>` : `
    ${bandsHtml(r.band, [['overall', 'Tổng (ước lượng)'], ['fluency', 'Trôi chảy'], ['vocabulary', 'Từ vựng'], ['grammar', 'Ngữ pháp'], ['pronunciation', 'Phát âm']])}
    <p class="muted small">Band chỉ là ước lượng từ phụ đề, để theo dõi tiến bộ, không thay điểm thi thật.</p>
    <div class="card tint" style="margin:12px 0"><b>Coach nhận xét:</b> ${esc(r.summary_vi)}</div>
    <div class="grid g2">
      <div class="card"><h3>👍 Anh làm tốt</h3><ul style="margin:0;padding-left:20px">${(r.good || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div class="card"><h3>➡️ Buổi sau nên tập</h3><p style="margin:0">${esc(r.next_vi)}</p></div>
    </div>
    <div class="card" style="margin-top:14px"><h3>🛠️ Câu nên sửa (bấm 🔊 để nghe rồi nói theo)</h3>
      ${(r.fixes || []).map(f => `<div class="fix"><div class="said">${esc(f.said)}</div><div class="better">${esc(f.better)} <button class="say" data-say="${esc(f.better)}">🔊</button></div><div class="muted small">${esc(f.why_vi)}</div></div>`).join('')}</div>
    <div class="card" style="margin-top:14px"><h3>🗂️ Từ mới (đã thêm vào Sổ từ)</h3>
      ${(r.vocab || []).map(v => `<div><b>${esc(v.word)}</b> <span class="muted">${esc(v.ipa)}</span> <button class="say" data-sayw="${esc(v.word)}">🔊</button> · ${esc(v.meaning_vi)}<div class="muted small">${esc(v.example)}</div></div>`).join('<hr style="border:0;border-top:1px solid var(--line)">')}</div>`}
    <details class="card" style="margin-top:14px"><summary><b>Toàn bộ hội thoại</b></summary><div class="chat" style="margin-top:10px">${turns}</div></details>`;
  $('#back').onclick = () => go('speak');
}

/* ---------------- Nghe ---------------- */
const LK = [['work', 'Hội thoại công việc'], ['ielts1', 'IELTS Section 1'], ['ielts3', 'IELTS Section 3'], ['news', 'Tin tức / podcast']];
VIEWS.listen = async () => {
  let kind = localStorage.ec_lk || 'work';
  const draw = () => {
    main().innerHTML = `<h1>🎧 Luyện nghe</h1><p class="muted">Coach soạn bài nghe mới theo trình độ của anh (hơi cao hơn trình độ hiện tại một chút). Nghe ý chính trước, rồi làm câu hỏi, cuối cùng mới xem lời thoại.</p>
      <div class="card"><h3>Loại bài</h3>${LK.map(k => `<span class="chip ${k[0] === kind ? 'on' : ''}" data-k="${k[0]}">${k[1]}</span>`).join('')}
      <input type="text" id="tp" placeholder="Chủ đề (không bắt buộc), VD: launching a new beer, booking a hotel"><div style="margin-top:12px"><button class="btn primary big" id="mk">Tạo bài nghe</button></div></div>
      <h2 style="margin-top:22px">Đã làm</h2><div class="list card" id="hist"></div>`;
    $$('[data-k]').forEach(e => e.onclick = () => { kind = e.dataset.k; localStorage.ec_lk = kind; draw(); });
    $('#mk').onclick = () => make($('#tp').value.trim());
    histList($('#hist'), 'listening');
  };
  const make = async topic => {
    loading('Coach đang soạn bài và thu âm… (khoảng 30–60 giây)');
    try { const d = await api('listening', { kind, topic }); doListen(d, kind); } catch (e) { errBox(e, () => make(topic)); }
  };
  draw();
};
function player(src) {
  const a = new Audio(src); a.preload = 'auto';
  const el = document.createElement('div'); el.className = 'card player';
  el.innerHTML = `<button class="pbtn">▶</button><button class="btn" data-b>↺ 5s</button><input type="range" min="0" max="100" value="0" step="0.1"><span class="tm small muted">0:00</span>
    <select style="width:auto"><option value="0.75">Chậm 0.75×</option><option value="0.9">0.9×</option><option value="1" selected>Bình thường</option></select>`;
  const pb = $('.pbtn', el), rg = $('input', el), tm = $('.tm', el), fm = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  let plays = 0;
  pb.onclick = () => { if (a.paused) { a.play(); } else a.pause(); };
  a.onplay = () => { pb.textContent = '❚❚'; if (a.currentTime < 0.5) plays++; }; a.onpause = a.onended = () => { pb.textContent = '▶'; };
  a.ontimeupdate = () => { if (a.duration) { rg.value = a.currentTime / a.duration * 100; tm.textContent = fm(a.currentTime) + ' / ' + fm(a.duration); } };
  rg.oninput = () => { if (a.duration) a.currentTime = rg.value / 100 * a.duration; };
  $('[data-b]', el).onclick = () => { a.currentTime = Math.max(0, a.currentTime - 5); };
  $('select', el).onchange = e => { a.playbackRate = +e.target.value; };
  el.audio = a; el.plays = () => plays;
  return el;
}
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9%.£$ ]/g, ' ').replace(/\s+/g, ' ').trim();
function quizHtml(qs) {
  return qs.map((q, i) => `<div class="q" data-i="${i}"><b>${i + 1}.</b> ${esc(q.type === 'tfng' ? q.q : q.q)}
    ${q.type === 'mcq' ? q.options.map((o, j) => `<label class="opt" data-j="${j}">${esc(o)}</label>`).join('')
      : q.type === 'tfng' ? ['TRUE', 'FALSE', 'NOT GIVEN'].map(o => `<label class="opt" data-j="${o}">${o}</label>`).join('')
      : `<div><input type="text" class="gap" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Điền 1–2 từ / số"></div>`}
    <div class="expl hide"></div></div>`).join('');
}
function bindQuiz(root) {
  $$('.q', root).forEach(q => $$('.opt', q).forEach(o => o.onclick = () => { if (root.dataset.done) return; $$('.opt', q).forEach(x => x.classList.remove('on')); o.classList.add('on'); }));
}
function gradeQuiz(root, qs) {
  let ok = 0; const wrong = [];
  qs.forEach((q, i) => {
    const el = $(`.q[data-i="${i}"]`, root); let right = false;
    if (q.type === 'gap') {
      const inp = $('input', el), v = norm(inp.value);
      right = [q.answer, ...(q.accept || [])].some(a => norm(a) === v && v);
      inp.classList.add(right ? 'right' : 'wrong'); inp.disabled = true;
    } else {
      const sel = $('.opt.on', el), want = q.type === 'mcq' ? String(q.answer) : String(q.answer).toUpperCase();
      right = !!sel && sel.dataset.j === want;
      $$('.opt', el).forEach(o => { if (o.dataset.j === want) o.classList.add('right'); else if (o === sel) o.classList.add('wrong'); });
    }
    if (right) ok++; else wrong.push(q.q);
    const ex = $('.expl', el); ex.classList.remove('hide');
    ex.innerHTML = (right ? '✅ ' : `❌ Đáp án: <b>${esc(q.type === 'mcq' ? q.options[q.answer] : q.answer)}</b> · `) + esc(q.explain_vi || '');
  });
  root.dataset.done = 1;
  return { ok, n: qs.length, wrong };
}
function vocabBox(list, src) {
  if (!list || !list.length) return '';
  return `<div class="card" style="margin-top:14px"><div class="row"><h3 class="grow">🗂️ Từ hay trong bài</h3><button class="btn" id="addv">+ Thêm tất cả vào Sổ từ</button></div>
    ${list.map(v => `<div style="padding:4px 0"><b>${esc(v.word)}</b> <span class="muted">${esc(v.ipa)}</span> <button class="say" data-sayw="${esc(v.word)}">🔊</button> · ${esc(v.meaning_vi)}<div class="muted small">${esc(v.example)}</div></div>`).join('')}</div>`;
}
function bindVocab(list, src) {
  const b = $('#addv'); if (!b) return;
  b.onclick = async () => { const r = await api('vocab-add', { items: list, source: src }); b.disabled = true; b.textContent = `Đã thêm ${r.added} từ`; };
}
async function doListen(d, kind) {
  let src; try { src = await audioSrc(d.audio, d.audioN); } catch (e) { return errBox(e, () => go('listen')); }
  const t0 = Date.now();
  main().innerHTML = `<div class="row"><h1 class="grow">🎧 ${esc(d.title)}</h1><button class="btn" id="back">‹ Bài khác</button></div>
    <p class="muted">${esc(d.context_vi)}</p><div id="pl"></div>
    <p class="note" style="margin-top:12px">Bước 1: nghe 1 lần, chưa nhìn câu hỏi, đoán ý chính. Bước 2: nghe lại và làm câu hỏi (được nghe tối đa 2–3 lần, dùng tốc độ chậm nếu cần). Bước 3: nộp bài, xem lời thoại.</p>
    <div class="card" id="qz" style="margin-top:12px"><h3>Câu hỏi</h3>${quizHtml(d.questions || [])}<button class="btn primary big" id="sub" style="margin-top:12px">Nộp bài</button></div>
    <div id="after"></div>`;
  const pl = player(src); $('#pl').appendChild(pl);
  $('#back').onclick = () => { pl.audio.pause(); go('listen'); };
  leaveHook = () => pl.audio.pause();
  bindQuiz($('#qz'));
  $('#sub').onclick = async () => {
    const r = gradeQuiz($('#qz'), d.questions || []); $('#sub').remove();
    $('#after').innerHTML = `<div class="card tint" style="margin-top:14px"><h2>Đúng ${r.ok}/${r.n} câu ${r.ok / r.n >= 0.8 ? '🎉' : r.ok / r.n >= 0.5 ? '👍' : '💪'}</h2><p class="muted" style="margin:0">Số lần nghe: ${pl.plays()}. Giờ anh đọc lời thoại, nghe lại đoạn mình sai, và thử nói theo (shadowing).</p></div>
      <div class="card script" style="margin-top:14px"><h3>📝 Lời thoại</h3>${(d.script || []).map(l => `<p><b>${esc(l.speaker)}:</b> ${esc(l.text)}</p>`).join('')}</div>${vocabBox(d.vocab)}`;
    bindVocab(d.vocab, 'listening');
    api('result', { skill: 'listening', kind, title: d.title, score: `${r.ok}/${r.n}`, minutes: +((Date.now() - t0) / 60e3).toFixed(1), wrong: r.wrong }).then(refresh);
  };
}

/* ---------------- Đọc ---------------- */
const RK = [['work', 'Email / báo cáo công việc'], ['ielts', 'IELTS Academic'], ['article', 'Bài báo marketing, sự nghiệp']];
VIEWS.read = async () => {
  let kind = localStorage.ec_rk || 'work';
  const draw = () => {
    main().innerHTML = `<h1>📖 Luyện đọc</h1><p class="muted">Đọc lướt lấy ý chính trước, rồi làm câu hỏi. Gặp từ lạ: <b>chạm vào từ</b> để xem nghĩa và thêm vào Sổ từ.</p>
      <div class="card"><h3>Loại bài</h3>${RK.map(k => `<span class="chip ${k[0] === kind ? 'on' : ''}" data-k="${k[0]}">${k[1]}</span>`).join('')}
      <input type="text" id="tp" placeholder="Chủ đề (không bắt buộc), VD: rural retail in Vietnam, sustainable packaging"><div style="margin-top:12px"><button class="btn primary big" id="mk">Tạo bài đọc</button></div></div>
      <h2 style="margin-top:22px">Đã làm</h2><div class="list card" id="hist"></div>`;
    $$('[data-k]').forEach(e => e.onclick = () => { kind = e.dataset.k; localStorage.ec_rk = kind; draw(); });
    $('#mk').onclick = () => make($('#tp').value.trim());
    histList($('#hist'), 'reading');
  };
  const make = async topic => {
    loading('Coach đang soạn bài đọc… (khoảng 15–30 giây)');
    try { const d = await api('reading', { kind, topic }); doRead(d, kind); } catch (e) { errBox(e, () => make(topic)); }
  };
  draw();
};
function wordsHtml(p) { return esc(p).replace(/[A-Za-z][A-Za-z'’-]*/g, w => `<span class="w">${w}</span>`); }
function bindWords(root) {
  root.onclick = async e => {
    const w = e.target.closest('.w'); if (!w) return;
    const sentence = (w.parentElement.textContent.match(new RegExp('[^.!?]*\\b' + w.textContent.replace(/[^\w]/g, '') + '\\b[^.!?]*[.!?]?')) || [''])[0].trim();
    const p = pop(`<div class="loading"><span class="spin"></span> Đang tra “${esc(w.textContent)}”…</div>`);
    try {
      const r = await api('explain', { word: w.textContent, sentence });
      $('.card', p).innerHTML = `<h2>${esc(r.word)} <button class="say" data-sayw="${esc(r.word)}">🔊</button></h2><p class="muted">${esc(r.ipa)} · ${esc(r.pos)}</p>
        <p style="font-size:18px"><b>${esc(r.meaning_vi)}</b></p><p><i>${esc(r.example)}</i></p>
        ${(r.collocations || []).length ? `<p class="small muted">Hay đi với: ${r.collocations.map(esc).join(' · ')}</p>` : ''}
        <div class="row"><button class="btn primary" id="av">+ Thêm vào Sổ từ</button><button class="btn" data-close>Đóng</button></div>`;
      $('#av').onclick = async () => { await api('vocab-add', { items: [{ word: r.word, meaning_vi: r.meaning_vi, example: r.example || sentence, ipa: r.ipa }], source: 'reading' }); p.classList.add('hide'); toast('Đã thêm “' + r.word + '” vào Sổ từ'); };
    } catch (er) { $('.card', p).innerHTML = `<p class="err">${esc(er.message)}</p><button class="btn" data-close>Đóng</button>`; }
  };
}
function doRead(d, kind) {
  const t0 = Date.now();
  main().innerHTML = `<div class="row"><h1 class="grow">📖 ${esc(d.title)}</h1><button class="btn" id="back">‹ Bài khác</button></div>
    <div class="grid g2" style="align-items:start">
      <div class="card passage" id="ps">${(d.paragraphs || []).map(p => `<p>${wordsHtml(p)}</p>`).join('')}</div>
      <div><div class="card" id="qz"><h3>Câu hỏi</h3>${quizHtml(d.questions || [])}<button class="btn primary big" id="sub" style="margin-top:12px">Nộp bài</button></div><div id="after"></div></div>
    </div>`;
  $('#back').onclick = () => go('read');
  bindWords($('#ps')); bindQuiz($('#qz'));
  $('#sub').onclick = () => {
    const r = gradeQuiz($('#qz'), d.questions || []); $('#sub').remove();
    $('#after').innerHTML = `<div class="card tint" style="margin-top:14px"><h2>Đúng ${r.ok}/${r.n} câu ${r.ok / r.n >= 0.8 ? '🎉' : r.ok / r.n >= 0.5 ? '👍' : '💪'}</h2><p class="muted" style="margin:0">Xem giải thích ở từng câu. Câu sai: tìm lại đoạn văn có đáp án.</p></div>${vocabBox(d.vocab)}`;
    bindVocab(d.vocab, 'reading');
    api('result', { skill: 'reading', kind, title: d.title, score: `${r.ok}/${r.n}`, minutes: +((Date.now() - t0) / 60e3).toFixed(1), wrong: r.wrong }).then(refresh);
  };
}

/* ---------------- Viết ---------------- */
const WK = [['email', 'Email công việc'], ['report', 'Báo cáo / cập nhật ngắn'], ['ielts1', 'IELTS Task 1 (biểu đồ)'], ['ielts2', 'IELTS Task 2 (nghị luận)']];
VIEWS.write = async () => {
  let kind = localStorage.ec_wk || 'email';
  const draw = () => {
    main().innerHTML = `<h1>✍️ Luyện viết</h1><p class="muted">Coach ra đề, anh viết, Coach chấm theo 4 tiêu chí IELTS và chỉ từng lỗi. Anh tự sửa lần 2 rồi mới xem bài mẫu: cách này nhớ lâu hơn.</p>
      <div class="card"><h3>Loại bài</h3>${WK.map(k => `<span class="chip ${k[0] === kind ? 'on' : ''}" data-k="${k[0]}">${k[1]}</span>`).join('')}
      <input type="text" id="tp" placeholder="Chủ đề (không bắt buộc), VD: xin nghỉ phép, đề xuất thêm ngân sách trưng bày"><div style="margin-top:12px"><button class="btn primary big" id="mk">Ra đề</button></div></div>
      <h2 style="margin-top:22px">Bài đã viết</h2><div class="list card" id="hist"></div>`;
    $$('[data-k]').forEach(e => e.onclick = () => { kind = e.dataset.k; localStorage.ec_wk = kind; draw(); });
    $('#mk').onclick = async () => {
      const topic = $('#tp').value.trim(); loading('Coach đang ra đề…');
      try { const t = await api('writing-task', { kind, topic }); doWrite(t, kind); } catch (e) { errBox(e, () => go('write')); }
    };
    histList($('#hist'), 'writing');
  };
  draw();
};
function chartSvg(c) {
  if (!c || !c.labels) return '';
  const W = 560, H = 280, L = 50, B = 40, T = 30, cols = ['#1f7a3f', '#e2a21a', '#1f5f9a'];
  const all = c.series.flatMap(s => s.values), max = Math.max(...all) * 1.15 || 1;
  const x = i => L + (W - L - 10) * (i + 0.5) / c.labels.length, y = v => H - B - (H - B - T) * v / max;
  let g = '';
  for (let k = 0; k <= 4; k++) { const v = max * k / 4; g += `<line x1="${L}" x2="${W - 10}" y1="${y(v)}" y2="${y(v)}" stroke="#e5ece8"/><text x="${L - 6}" y="${y(v) + 4}" font-size="11" text-anchor="end" fill="#6b7a71">${+v.toFixed(v < 10 ? 1 : 0)}</text>`; }
  c.labels.forEach((l, i) => { g += `<text x="${x(i)}" y="${H - B + 18}" font-size="12" text-anchor="middle" fill="#1d2a22">${esc(l)}</text>`; });
  const bw = (W - L - 10) / c.labels.length * 0.7 / c.series.length;
  c.series.forEach((s, si) => {
    if (c.type === 'line') g += `<polyline fill="none" stroke="${cols[si]}" stroke-width="2.5" points="${s.values.map((v, i) => x(i) + ',' + y(v)).join(' ')}"/>` + s.values.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="3.5" fill="${cols[si]}"/>`).join('');
    else s.values.forEach((v, i) => { const bx = x(i) - bw * c.series.length / 2 + si * bw; g += `<rect x="${bx}" y="${y(v)}" width="${bw - 2}" height="${H - B - y(v)}" fill="${cols[si]}" rx="2"/>`; });
  });
  const lg = c.series.map((s, si) => `<span style="display:inline-flex;align-items:center;gap:5px;margin-right:12px"><i style="width:12px;height:12px;background:${cols[si]};display:inline-block;border-radius:2px"></i>${esc(s.name)}</span>`).join('');
  return `<div class="card" style="margin:10px 0"><b>${esc(c.title)}</b> <span class="muted small">(${esc(c.unit)})</span><svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:${W}px;display:block">${g}</svg><div class="small">${lg}</div></div>`;
}
function doWrite(t, kind, prevText, attempt = 1) {
  const t0 = Date.now();
  main().innerHTML = `<div class="row"><h1 class="grow">✍️ ${esc(t.title)}</h1><button class="btn" id="back">‹ Đề khác</button></div>
    <div class="grid g2" style="align-items:start">
      <div><div class="card"><p style="white-space:pre-wrap;margin-top:0">${esc(t.prompt)}</p>${chartSvg(t.chart)}
        <p class="small"><b>Gợi ý:</b> ${esc(t.hint_vi)}</p>
        <p class="small"><b>Cụm từ nên dùng:</b><br>${(t.phrases || []).map(p => `<span class="chip">${esc(p)}</span>`).join('')}</p>
        <p class="small muted">Tối thiểu ${esc(t.min_words || '')} từ · Gợi ý thời gian ${esc(t.minutes || '')} phút</p></div></div>
      <div class="card"><div class="row"><b class="grow">${attempt > 1 ? 'Lần 2: sửa các lỗi Coach chỉ' : 'Bài của anh'}</b><span class="small muted" id="wc">0 từ</span></div>
        <textarea id="tx" rows="16" placeholder="Viết ở đây…" spellcheck="false" autocapitalize="sentences">${esc(prevText || '')}</textarea>
        <button class="btn primary big" id="sub" style="margin-top:10px">Nộp cho Coach chấm</button></div>
    </div>`;
  const tx = $('#tx'), key = 'ec_draft_' + kind, wc = () => { const n = (tx.value.match(/[A-Za-z0-9'’-]+/g) || []).length; $('#wc').textContent = n + ' từ'; return n; };
  if (!prevText && localStorage[key] && JSON.parse(localStorage[key]).title === t.title) tx.value = JSON.parse(localStorage[key]).text;
  wc(); tx.oninput = () => { wc(); localStorage[key] = JSON.stringify({ title: t.title, text: tx.value }); };
  $('#back').onclick = () => go('write');
  $('#sub').onclick = async () => {
    if (wc() < 20) return toast('Bài hơi ngắn, anh viết thêm chút nữa nhé');
    const text = tx.value; loading('Coach đang chấm bài… (khoảng 20–40 giây)');
    try {
      const s = await api('writing-grade', { kind, task: t, text, minutes: +((Date.now() - t0) / 60e3).toFixed(1) });
      delete localStorage[key]; s.attempt = attempt; refresh(); renderWriteResult(s);
    } catch (e) { errBox(e, () => doWrite(t, kind, text, attempt)); }
  };
}
function markErrors(text, errs) {
  let html = esc(text);
  const used = [];
  (errs || []).forEach((e, i) => {
    const o = esc(e.original || ''); if (!o || o.length < 2) return;
    const at = html.indexOf(o); if (at < 0 || used.some(([a, b]) => at < b && at + o.length > a)) return;
    const cls = e.type === 'vocab' ? 'vocab' : e.type === 'style' ? 'style' : '';
    const rep = `<mark class="${cls}" data-e="${i}">${o}</mark>`;
    html = html.slice(0, at) + rep + html.slice(at + o.length);
    const d = rep.length - o.length; used.forEach(u => { if (u[0] > at) { u[0] += d; u[1] += d; } }); used.push([at, at + rep.length]);
  });
  return html;
}
function renderWriteResult(s, fromHist) {
  const r = s.report || {};
  main().innerHTML = `<div class="row"><h1 class="grow">Kết quả bài viết</h1><button class="btn" id="back">‹ ${fromHist ? 'Quay lại' : 'Đề khác'}</button></div>
    <p class="muted">${esc(s.title)} · ${esc(r.word_count || '')} từ · ${fmtD(s.ts)}</p>
    ${bandsHtml(r.band, [['overall', 'Tổng (ước lượng)'], ['task', 'Đáp ứng đề'], ['coherence', 'Mạch lạc'], ['lexical', 'Từ vựng'], ['grammar', 'Ngữ pháp']])}
    <div class="card tint" style="margin:12px 0"><b>Coach nhận xét:</b> ${esc(r.summary_vi)}</div>
    <div class="grid g2" style="align-items:start">
      <div class="card"><h3>Bài của anh <span class="small muted">(chạm vào chỗ tô để xem cách sửa · <span class="tag red">ngữ pháp</span> <span class="tag amb">từ</span> <span class="tag blue">văn phong</span>)</span></h3><div class="essay" id="es">${markErrors(s.text, r.errors)}</div></div>
      <div>
        <div class="card"><h3>Danh sách lỗi (${(r.errors || []).length})</h3>${(r.errors || []).map(e => `<div class="fix"><span class="said">${esc(e.original)}</span> → <span class="better">${esc(e.correction)}</span><div class="muted small">${esc(e.explain_vi)}</div></div>`).join('')}</div>
        <div class="card" style="margin-top:14px"><h3>💡 Mẹo lên band</h3><ul style="margin:0;padding-left:20px">${(r.tips_vi || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      </div>
    </div>
    <div class="row" style="margin-top:14px">${!fromHist && s.task ? '<button class="btn primary big" id="again">✏️ Tự sửa và nộp lần 2</button>' : ''}<button class="btn big" id="model">Xem bài mẫu (band cao hơn 1 bậc)</button></div>
    <div id="mdl"></div>${vocabBox(r.vocab)}`;
  $('#back').onclick = () => go('write');
  bindVocab(r.vocab, 'writing');
  $('#es').onclick = e => { const m = e.target.closest('mark'); if (!m) return; const x = r.errors[+m.dataset.e]; pop(`<p><span class="said" style="color:var(--red)">${esc(x.original)}</span> → <b style="color:var(--g)">${esc(x.correction)}</b></p><p>${esc(x.explain_vi)}</p><button class="btn" data-close>Đóng</button>`); };
  $('#model').onclick = () => { $('#mdl').innerHTML = `<div class="card" style="margin-top:14px"><h3>Bài mẫu</h3><div class="essay">${esc(r.improved)}</div></div>`; $('#model').remove(); };
  const ag = $('#again'); if (ag) ag.onclick = () => doWrite(s.task, s.mode, s.text, (s.attempt || 1) + 1);
}

/* ---------------- Sổ từ ---------------- */
VIEWS.vocab = async mode => {
  loading('Đang mở sổ từ…');
  const all = await api('vocab'), td = S.today, due = all.filter(v => v.due <= td);
  if (mode === 'review' && due.length) return review(due);
  main().innerHTML = `<div class="row"><h1 class="grow">🗂️ Sổ từ</h1>${due.length ? `<button class="btn primary big" id="rv">Ôn ${due.length} từ đến hạn</button>` : '<span class="tag">Hôm nay đã ôn xong 🎉</span>'}</div>
    <p class="muted">Từ mới từ các buổi nói, nghe, đọc, viết tự vào đây. Ôn theo lịch 1–2–4–7–15–30 ngày: nhớ thì giãn ra, quên thì ôn lại từ đầu.</p>
    <form class="card row" id="af"><input type="text" id="aw" class="grow" placeholder="Thêm từ / cụm từ (VD: follow up, in charge of)"><button class="btn primary">Thêm</button></form>
    <div class="card vlist" style="margin-top:14px">${all.length ? all.slice().reverse().map(v => `<div class="vi"><b>${esc(v.word)} <button class="say" data-sayw="${esc(v.word)}">🔊</button></b><div class="grow">${esc(v.meaning)}<div class="muted small">${esc(v.example)}</div></div><span class="tag ${v.box >= 4 ? '' : v.box >= 2 ? 'blue' : 'amb'}">Hộp ${v.box}</span><button class="say" data-del="${v.id}" title="Xoá">🗑️</button></div>`).join('') : '<p class="muted">Sổ trống. Học một buổi là có từ ngay.</p>'}</div>`;
  if (due.length) $('#rv').onclick = () => review(due);
  $('#af').onsubmit = async e => {
    e.preventDefault(); const w = $('#aw').value.trim(); if (!w) return;
    const r = await api('explain', { word: w, sentence: '' });
    await api('vocab-add', { items: [{ word: r.word || w, meaning_vi: r.meaning_vi, example: r.example, ipa: r.ipa }], source: 'manual' });
    toast('Đã thêm “' + (r.word || w) + '”'); VIEWS.vocab();
  };
  $$('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Xoá từ này?')) return; await api('vocab-del', { id: b.dataset.del }); VIEWS.vocab(); });
};
function review(list) {
  list = list.slice().sort(() => Math.random() - 0.5);
  let i = 0, ok = 0;
  const show = () => {
    if (i >= list.length) { refresh(); main().innerHTML = `<div class="card" style="text-align:center"><h1>Xong! 🎉</h1><p>Nhớ ${ok}/${list.length} từ. Từ nào quên sẽ quay lại ngày mai.</p><button class="btn primary big" id="h">Về Hôm nay</button></div>`; $('#h').onclick = () => go('home'); return; }
    const v = list[i]; let flipped = false;
    const ex = v.example ? esc(v.example).replace(new RegExp(esc(v.word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), '_____') : '';
    main().innerHTML = `<div class="row"><h1 class="grow">Ôn từ</h1><span class="muted">${i + 1}/${list.length}</span></div>
      <div class="card flash" id="fc"><div><div class="word">${esc(v.word)}</div><p class="muted">${esc(v.ipa)}</p><p class="muted">Nghĩa là gì? Thử đặt 1 câu với từ này (nói to). Chạm để xem đáp án.</p></div></div>
      <div class="row" style="margin-top:14px;justify-content:center"><button class="btn big" id="no" disabled>😕 Chưa nhớ</button><button class="btn primary big" id="yes" disabled>😊 Nhớ rồi</button></div>`;
    speakWord(v.word);
    $('#fc').onclick = () => { if (flipped) return speakWord(v.word); flipped = true; $('#fc').innerHTML = `<div><div class="word">${esc(v.word)}</div><p style="font-size:22px"><b>${esc(v.meaning)}</b></p><p><i>${esc(v.example)}</i></p></div>`; $('#no').disabled = $('#yes').disabled = false; };
    const ans = async good => { $('#no').disabled = $('#yes').disabled = true; if (good) ok++; await api('vocab-review', { id: v.id, ok: good }); i++; show(); };
    $('#no').onclick = () => ans(false); $('#yes').onclick = () => ans(true);
  };
  show();
}

/* ---------------- Tiến bộ ---------------- */
VIEWS.progress = async () => {
  await refresh();
  const ss = S.sessions, by = k => ss.filter(s => s.skill === k && s.band);
  const series = [['speaking', 'Nói', '#1f7a3f'], ['writing', 'Viết', '#1f5f9a']].map(([k, l, c]) => ({ l, c, pts: by(k).filter(s => isFinite(+s.band)).map(s => ({ t: s.ts, v: +s.band })) }));
  const W = 640, H = 240, L = 36, B = 28;
  const pts = series.flatMap(s => s.pts), t0 = pts.length ? Math.min(...pts.map(p => +new Date(p.t))) : 0, t1 = pts.length ? Math.max(...pts.map(p => +new Date(p.t))) : 1;
  const x = t => L + (W - L - 12) * (t1 === t0 ? 0.5 : (+new Date(t) - t0) / (t1 - t0)), y = v => H - B - (H - B - 10) * (v - 3) / 5;
  let g = '';
  for (let v = 3; v <= 8; v++) g += `<line x1="${L}" x2="${W - 12}" y1="${y(v)}" y2="${y(v)}" stroke="#e5ece8"/><text x="${L - 6}" y="${y(v) + 4}" font-size="11" text-anchor="end" fill="#6b7a71">${v}</text>`;
  series.forEach(s => { if (!s.pts.length) return; g += `<polyline fill="none" stroke="${s.c}" stroke-width="2.5" points="${s.pts.map(p => x(p.t) + ',' + y(p.v)).join(' ')}"/>` + s.pts.map(p => `<circle cx="${x(p.t)}" cy="${y(p.v)}" r="4" fill="${s.c}"><title>${esc(p.v)}</title></circle>`).join(''); });
  const lr = k => { const a = ss.filter(s => s.skill === k && s.score); if (!a.length) return '–'; const [o, n] = a.reduce((m, s) => { const [p, q] = s.score.split('/').map(Number); return [m[0] + p, m[1] + q]; }, [0, 0]); return Math.round(o / n * 100) + '%'; };
  const days = [...Array(14)].map((_, i) => { const d = new Date(Date.now() + 7 * 3600e3 - (13 - i) * 86400e3).toISOString().slice(0, 10); return d; });
  main().innerHTML = `<h1>📈 Tiến bộ</h1>
    <div class="grid g4" style="margin:14px 0">
      <div class="card stat"><b>${esc(by('speaking').slice(-1)[0]?.band ?? '–')}</b><span class="muted">Band nói gần nhất</span></div>
      <div class="card stat"><b>${esc(by('writing').slice(-1)[0]?.band ?? '–')}</b><span class="muted">Band viết gần nhất</span></div>
      <div class="card stat"><b>${lr('listening')}</b><span class="muted">Tỉ lệ đúng bài nghe</span></div>
      <div class="card stat"><b>${lr('reading')}</b><span class="muted">Tỉ lệ đúng bài đọc</span></div>
    </div>
    <div class="card"><h3>Band ước lượng theo thời gian</h3>${pts.length ? `<svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:${W}px">${g}</svg><div class="small">${series.map(s => `<span style="color:${s.c};font-weight:600;margin-right:14px">● ${s.l}</span>`).join('')}</div>` : '<p class="muted">Học vài buổi nói và viết là có biểu đồ.</p>'}</div>
    <div class="card" style="margin-top:14px"><h3>14 ngày gần nhất</h3><div class="row" style="gap:6px;align-items:flex-end">${days.map(d => { const v = (S.days || {})[d]; return `<div title="${d}" style="text-align:center;flex:1"><div style="height:34px;border-radius:6px;background:${v ? 'var(--g)' : 'var(--gl)'}"></div><span class="small muted">${d.slice(8)}</span></div>`; }).join('')}</div></div>
    <div class="grid g2" style="margin-top:14px;align-items:start">
      <div class="card"><h3>🎯 Lỗi lặp lại nhiều nhất</h3>${(S.profile.errors || []).length ? S.profile.errors.map(e => `<div class="fix"><b>${esc(e.error)}</b> <span class="tag amb">${esc(e.n)} lần</span>${e.fix ? `<div class="better small">${esc(e.fix)}</div>` : ''}</div>`).join('') : '<p class="muted">Chưa có.</p>'}</div>
      <div class="card"><h3>Lịch sử</h3><div class="list" id="hist"></div></div>
    </div>
    <div class="card" style="margin-top:14px"><h3>Cài đặt</h3>${FBM ? '<p class="muted small">Bản laptop (Firebase): đổi mật khẩu trên bản điện thoại/tablet (VPS).</p>' : ''}<form class="row" id="pf"><input type="password" id="po" placeholder="Mật khẩu cũ" style="max-width:200px"><input type="password" id="pn" placeholder="Mật khẩu mới" style="max-width:200px"><button class="btn">Đổi mật khẩu</button><button class="btn" type="button" id="lo">Đăng xuất</button></form></div>`;
  histList($('#hist'));
  if (FBM) { $('#po').remove(); $('#pn').remove(); $('#pf button:not([type])').remove(); }
  $('#pf').onsubmit = async e => { e.preventDefault(); try { await api('password', { old: $('#po').value, pw: $('#pn').value }); toast('Đã đổi mật khẩu'); $('#po').value = $('#pn').value = ''; } catch (er) { toast(er.message); } };
  $('#lo').onclick = async () => { await api('logout', {}); showLogin(); };
};

boot().catch(() => showLogin());
