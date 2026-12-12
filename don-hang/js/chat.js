/* Chat: nhóm, tin nhắn, thẻ đơn, vấn đề, lệnh /lên đơn (gõ như nhắn tin, Enter là gửi). */
import { reload } from './core.js?v=202612120626';
import { A, S, T, SM, esc, fmt, when, dshort, today, $, $$, isSR, isNPP, canOrder, MEID, pn, idName, convOf, myConvs, SRS, outName, ord, act, on, toast, sheet, closeSheet, rid } from './core.js?v=202612120626';
import { card } from './card.js?v=202612120626';

/* 09/12 · ẩn thông báo hệ thống về đơn (duyệt/báo key/đã key…) và đơn đã xoá: thẻ đơn đã hiện trạng thái */
/* 09/12 · đơn AI tự lên: thẻ đơn nằm luôn trong tin nhắn gốc, ẩn thẻ đơn rời cho đỡ rối */
let AIK = null, AIL = -1, AIO = new Set(); const aiO = () => { const M = S.ST.msgs; if (AIK !== M || AIL !== M.length) { AIK = M; AIL = M.length; AIO = new Set(); for (const m of M) if (m.ai) for (const d of m.ai) if (d.oid) AIO.add(d.oid); } return AIO; };
const vis = m => !(m.t === 'sys' && m.oid) && !(m.t === 'ord' && ((ord(m.oid) || {}).st === 'del' || aiO().has(m.oid)));
const seenOf = cv => ((S.ST.seen || {})[MEID()] || {})[cv] || 0;
export const unread = cv => S.ST.msgs.filter(m => T.inCv(m, cv) && !m.th && vis(m) && m.n > seenOf(cv) && m.by !== MEID()).length;
export const unreadAll = () => myConvs().reduce((a, c) => a + unread(c.id), 0);
function markSeen(cv) { const n = Math.max(0, ...S.ST.msgs.filter(m => T.inCv(m, cv) && !m.th).map(m => m.n)); if (n > seenOf(cv)) { S.ST.seen[MEID()] = S.ST.seen[MEID()] || {}; S.ST.seen[MEID()][cv] = n; S.NET.act({ type: 'seen', cv, n, rid: rid() }).catch(() => {}); } }
const myIssues = () => S.ST.issues.filter(v => myConvs().some(c => c.id === v.cv));
const late = v => v.due && v.st !== 'done' && v.due < today();
const AV = ['#0B8137', '#2f6fb5', '#a35f00', '#7b3fa0', '#c4122f', '#00808a', '#5b6d61', '#b0457a'];
const col = id => id === 'npp' ? '#a35f00' : id.startsWith('ss:') ? '#0B8137' : AV[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % AV.length];
const ini = n => String(n).split(/[\s·]+/).filter(Boolean).slice(-2).map(w => w[0]).join('').toUpperCase();
const av = id => id === 'sys' ? '<span class="av lg"><img src="icon.png" alt=""></span>' : `<span class="av" style="background:${col(id)}">${esc(ini(idName(id)))}</span>`;
const CVC = { all: ['#0B8137', 'TG3'], tt: ['#2f6fb5', 'TT'], td: ['#7b3fa0', 'TĐ'] };

/* ---------- khung chat (dựng 1 lần, sau đó chỉ cập nhật danh sách) ---------- */
export function viewChat(main) {
  if (!myConvs().some(c => c.id === S.UI.cv)) S.UI.cv = isSR() ? convOf(S.ME.who) : 'tt';
  if (!$('#chat', main)) {
    main.innerHTML = `<div class="chat" id="chat"><nav class="cvl" id="cvl"></nav>
     <section class="cm"><header class="cmh" id="cmh"></header><div class="pinb" id="pinb"></div><div class="ms" id="ms"></div>
      <div class="cp"><div class="smp" id="smp"></div><div class="tor" id="tor"></div>
       <div class="cpr"><button class="plus" data-a="plus" aria-label="Thêm">+</button>
        <div class="tw"><div class="gh" id="gh" aria-hidden="true"></div><textarea id="msgIn" rows="1" maxlength="2000"></textarea></div>
        <button class="send" data-a="sendMsg" aria-label="Gửi"><svg viewBox="0 0 24 24"><path d="M3 20l18-8L3 4v6l12 2-12 2z"/></svg></button></div></div></section></div>`;
    $('#msgIn').value = S.UI.drafts[S.UI.cv] || '';
    if (S.UI.cvOpen) $('#chat').classList.add('open');
  }
  paintList(); paintMsgs(); smartUI(); paintTo();
}
/* 10/12 · NPP/SS: chọn gửi cả nhóm hay riêng 1 sales (sales chỉ thấy tin của mình với NPP) */
function paintTo() { const el = $('#tor'); if (!el) return; if (isSR()) { el.innerHTML = '<span class="mu sm">🔒 Chỉ bạn, NPP và SS thấy tin của bạn</span>'; return; }
  const cv = S.UI.cv, L = SRS().filter(p => convOf(p.k) === cv); S.UI.to = S.UI.to || {}; const v = S.UI.to[cv] || '';
  const sig = cv + '|' + v + '|' + L.map(p => p.k).join(); if (el.dataset.sig === sig) return; el.dataset.sig = sig;
  el.innerHTML = `<label>Gửi cho <select id="toSel"><option value="">📢 Cả nhóm (mọi sales)</option>${L.map(p => `<option value="sr:${esc(p.k)}" ${v === 'sr:' + p.k ? 'selected' : ''}>🔒 Riêng ${esc(p.n)}</option>`).join('')}</select></label>`;
  $('#toSel').addEventListener('change', e => { S.UI.to[cv] = e.target.value; el.dataset.sig = ''; paintTo(); }); }
function paintList() {
  const cv = S.UI.cv;
  $('#cvl').innerHTML = `<h4>Nhóm</h4>${myConvs().map(c => { const L = S.ST.msgs.filter(m => T.inCv(m, c.id) && !m.th && vis(m)); const m = L[L.length - 1]; const u = unread(c.id);
    return `<button class="cv ${c.id === cv ? 'on' : ''}" data-a="cv" data-cv="${c.id}"><span class="av g" style="background:${CVC[c.id][0]}">${CVC[c.id][1]}</span><span class="ct"><b>${esc(c.n)}</b><span>${m ? esc(prev(m)) : ''}</span></span>${u ? `<i class="un">${u}</i>` : ''}</button>`; }).join('')}
   <h4>Vấn đề đang mở</h4>${myIssues().filter(v => v.st !== 'done').map(v => `<button class="cv" data-a="iss" data-id="${v.id}"><span class="av g" style="background:${late(v) ? '#c4122f' : '#a35f00'}">!</span><span class="ct"><b>${esc(v.title)}</b><span>${esc(idName(v.owner))} · ${v.due ? (v.due === today() ? 'hôm nay' : dshort(v.due)) : 'không hạn'}</span></span></button>`).join('') || '<p class="mu pad">Không có</p>'}`;
  const C = T.CONVS.find(c => c.id === cv);
  const cc = CVC[cv] || ['#0B8137', '?'], mem = S.ST.msgs.filter(m => T.inCv(m, cv) && !m.th).length;
  $('#cmh').innerHTML = `<button class="bk" data-a="back" aria-label="Quay lại"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><span class="av g" style="background:${cc[0]}">${cc[1]}</span><div class="ct"><b>${esc(C.n)}</b><span>${esc(C.d || '')}</span></div><button class="plus2" data-a="newIss" title="Tạo vấn đề">! Vấn đề</button>`;
  document.body.classList.toggle('cvopen', $('#chat').classList.contains('open'));
  $('#msgIn').placeholder = canOrder() ? (document.body.classList.contains('mob') ? 'Nhắn tin · /lên đơn' : 'Nhắn tin · gõ /lên đơn để lên đơn') : 'Nhắn ' + C.n + '…';
}
function prev(m) { if (m.t === 'ord') { const o = ord(m.oid); return `${idName(m.by)}: đơn ${m.oid}${o ? ' · ' + (o.out ? outName(o.out) : o.on || '') : ''}`; } if (m.t === 'iss') return 'Vấn đề mới'; return (m.by === 'sys' ? '' : idName(m.by) + ': ') + m.txt; }
function paintMsgs(force) {
  const ms = $('#ms'); const cv = S.UI.cv;
  const atBottom = force || ms.scrollHeight - ms.scrollTop - ms.clientHeight < 120 || ms.dataset.cv !== cv; const keep = ms.scrollTop;
  const pd = PEND.filter(p => p.cv === cv && !S.ST.msgs.some(m => m.n > p.n0 && m.by === MEID() && m.txt === p.txt)).map(p => ({ n: 0, cv, at: p.at, by: MEID(), t: 'msg', txt: p.txt, tmp: 1 }));
  let d0 = ''; const L = S.ST.msgs.filter(m => T.inCv(m, cv) && !m.th && vis(m)).concat(pd);
  const html = L.map(m => { let h = ''; const d = m.at.slice(0, 10); if (d !== d0) { d0 = d; h = `<div class="day">${d === today() ? 'Hôm nay' : dshort(d)}</div>`; } return h + msg(m); }).join('') || '<div class="empty">Chưa có tin nhắn</div>';
  /* 10/12 · iPhone: không vẽ lại khi tin không đổi (vẽ lại làm giật/ngắt cuộn) */
  const same = !force && ms.dataset.cv === cv && ms._h === html;
  if (!same) { ms.innerHTML = html; ms._h = html; }
  if (!ms._sb) { ms._sb = 1; ms._bot = true; ms.addEventListener('scroll', () => { ms._bot = ms.scrollHeight - ms.scrollTop - ms.clientHeight < 60; }, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(() => { if (ms._bot) ms.scrollTop = ms.scrollHeight; }).observe(ms); }
  ms.dataset.cv = cv; if (!same) { ms.scrollTop = atBottom ? ms.scrollHeight : keep; ms._bot = atBottom; } markSeen(cv); paintPins(cv); if (S.UI.barN) { const w = ms.querySelector(`.m[data-n="${S.UI.barN}"] .bw`); if (w) w.classList.add('act', ...(S.UI.barTop ? ['mtop'] : [])); }
}
const linkify = t => atify(esc(t).replace(/\b(DH-\d{4}-\d{3,})\b/g, '<button class="ref" data-a="open" data-id="$1">$1</button>'));
/* ---------- 09/12 · kiểu Lark: trả lời theo chủ đề, cảm xúc, ghim, @nhắc tên ---------- */
const RX = ['👍', '✅', '👀', '❤️', '😂', '🙏'];
const members = cv => { const L = ['npp', ...Object.keys(S.ST.users || {}), ...(isSR() ? [] : SRS().filter(p => convOf(p.k) === cv).map(p => 'sr:' + p.k))]; return L.filter((x, i) => L.indexOf(x) === i && x !== MEID()); };
const allNames = () => { const L = ['npp', ...Object.keys(S.ST.users || {}), ...SRS().map(p => 'sr:' + p.k)].map(x => idName(x)).filter(Boolean); return [...new Set(L)].sort((a, b) => b.length - a.length); };
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function atify(h) { const N = allNames(); if (!N.length || h.indexOf('@') < 0) return h; return h.replace(new RegExp('@(' + N.map(n => reEsc(esc(n))).join('|') + ')', 'g'), '<b class="at">@$1</b>'); }
const atMine = t => { const n = idName(MEID()); return !!n && t.includes('@' + n); };
function rxRow(m) { if (!m.rx) return ''; return `<div class="rxr">${Object.entries(m.rx).map(([e, a]) => `<button class="rx ${a.includes(MEID()) ? 'on' : ''}" data-a="react" data-n="${m.n}" data-e="${e}" title="${esc(a.map(x => idName(x)).join(', '))}">${e} ${a.length}</button>`).join('')}</div>`; }
const thOf = n => S.ST.msgs.filter(x => x.th === 'm:' + n);
const thSeen = th => (((S.ST.seenTh || {})[MEID()]) || {})[th] || 0;
function thChip(m) { const R = thOf(m.n); if (!R.length) return ''; const last = R[R.length - 1]; const who = [...new Set(R.map(x => x.by))].slice(-3);
  const nw = R.some(x => x.n > thSeen('m:' + m.n) && x.by !== MEID());
  return `<button class="thc ${nw ? 'new' : ''}" data-a="mth" data-n="${m.n}">${who.map(av).join('')}<b>${R.length} trả lời</b><span class="mu">· ${when(last.at)}</span>${nw ? '<i>mới</i>' : ''}</button>`; }
const mtb = m => `<div class="mtb"><div class="mtr">${RX.map(e => `<button data-a="react" data-n="${m.n}" data-e="${e}">${e}</button>`).join('')}</div><div class="mta">
  <button data-a="mth" data-n="${m.n}">↩<span>Trả lời</span></button><button data-a="pin" data-n="${m.n}">📌<span>${m.pin ? 'Bỏ ghim' : 'Ghim'}</span></button><button data-a="mkIss" data-n="${m.n}">❗<span>Vấn đề</span></button><button data-a="mcopy" data-n="${m.n}">📋<span>Chép</span></button>${m.by !== MEID() && m.by !== 'sys' ? `<button data-a="matReply" data-n="${m.n}">@<span>Nhắc</span></button>` : ''}</div></div>`;
function msgMenu(n) { const m = S.ST.msgs.find(x => x.n === n); if (!m) return; S.UI.open = null;
  sheet('Tin nhắn<small>' + esc(idName(m.by)) + ' · ' + when(m.at) + '</small>', `<p class="q">“${esc((m.txt || '').slice(0, 160))}”</p>
   <div class="rxpick">${RX.map(e => `<button data-a="react" data-n="${n}" data-e="${e}" data-close="1">${e}</button>`).join('')}</div>
   <div class="mmenu"><button data-a="mth" data-n="${n}">↩ Trả lời theo chủ đề</button><button data-a="pin" data-n="${n}">📌 ${m.pin ? 'Bỏ ghim' : 'Ghim tin nhắn'}</button>
   <button data-a="mkIss" data-n="${n}">❗ Tạo vấn đề cần xử lý</button><button data-a="mcopy" data-n="${n}">📋 Sao chép</button>${m.by !== MEID() && m.by !== 'sys' ? `<button data-a="matReply" data-n="${n}">@ Nhắc ${esc(idName(m.by))}</button>` : ''}</div>`); }
const thList = R => R.map(x => `<div class="tm">${av(x.by)}<div><b>${esc(idName(x.by))}</b> <span class="mu sm">${when(x.at)}</span><p>${linkify(x.txt)}</p></div></div>`).join('') || '<p class="mu">Chưa có trả lời · trả lời ở đây để không lẫn vào nhóm</p>';
function openTh(n) { const m = S.ST.msgs.find(x => x.n === n); if (!m) return; S.UI.open = { k: 'm', n }; const th = 'm:' + n; const R = thOf(n);
  const fo = document.activeElement && document.activeElement.id === 'thIn'; const dv = $('#thIn') ? $('#thIn').value : (S.UI.drafts[th] || '');
  sheet(`Chủ đề<small>${esc(idName(m.by))} · ${when(m.at)} · ${R.length} trả lời</small>`,
    `<div class="throot">${av(m.by)}<div><b>${esc(idName(m.by))}</b> <span class="mu sm">${when(m.at)}</span><p>${linkify(m.txt || '')}</p>${rxRow(m)}</div></div>
     <div class="thr" data-h="${R.length}">${thList(R)}</div>
     <div class="reply"><textarea id="thIn" rows="1" maxlength="2000" placeholder="Trả lời theo chủ đề…">${esc(dv)}</textarea><button class="btn p" data-a="sendMTh" data-th="${th}">Gửi</button></div>`);
  const r = $('#sh .thr'); if (r) r.lastElementChild?.scrollIntoView({ block: 'end' }); if (fo) $('#thIn')?.focus();
  const mx = Math.max(0, ...R.map(x => x.n)); if (mx > thSeen(th)) { S.ST.seenTh = S.ST.seenTh || {}; (S.ST.seenTh[MEID()] = S.ST.seenTh[MEID()] || {})[th] = mx; S.NET.act({ type: 'seenTh', th, n: mx, rid: rid() }).catch(() => {}); } }
function paintPins(cv) { const el = $('#pinb'); if (!el) return; const P = S.ST.msgs.filter(m => T.inCv(m, cv) && m.pin && !m.th); if (!P.length) { el.innerHTML = ''; el.hidden = true; return; } el.hidden = false; const l = P[P.length - 1];
  el.innerHTML = `<button data-a="jump" data-n="${l.n}"><span>📌</span><div><b>${P.length > 1 ? P.length + ' tin đã ghim' : 'Tin đã ghim'}</b><small>${esc(idName(l.by))}: ${esc((l.txt || l.oid || '').slice(0, 80))}</small></div></button>${P.length > 1 ? `<button class="lnk sm" data-a="pins">Xem hết</button>` : ''}`; }
on('react', async el => { const n = +el.dataset.n, e = el.dataset.e; const m = S.ST.msgs.find(x => x.n === n); if (!m) return;
  m.rx = m.rx || {}; const a = m.rx[e] = m.rx[e] || []; const i = a.indexOf(MEID()); if (i >= 0) a.splice(i, 1); else a.push(MEID()); if (!a.length) delete m.rx[e];   /* hiện ngay, máy chủ ghi sau */
  if (el.dataset.close) closeSheet(); paintMsgs(); if (S.UI.open && S.UI.open.k === 'm') openTh(S.UI.open.n); await act('react', { n, e }); });
on('mth', el => openTh(+el.dataset.n));
on('mmore', el => { const b = document.querySelector(`#ms [data-lp="${el.dataset.n}"]`); if (b) ctxMenu(b); });
on('pin', async el => { closeSheet(); await act('pin', { n: +el.dataset.n }, 'Đã cập nhật ghim'); });
on('mcopy', el => { const m = S.ST.msgs.find(x => x.n === +el.dataset.n); closeSheet(); if (m && navigator.clipboard) navigator.clipboard.writeText(m.txt || '').then(() => toast('Đã sao chép')); });
on('matReply', el => { const m = S.ST.msgs.find(x => x.n === +el.dataset.n); closeSheet(); if (m) { const i = $('#msgIn'); setIn((i.value ? i.value.replace(/\s*$/, ' ') : '') + '@' + idName(m.by) + ' '); } });
on('jump', el => { closeSheet(); const t = $(`#ms .m[data-n="${el.dataset.n}"]`); if (t) { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash'); } else toast('Tin đã cũ, không còn trong khung chat'); });
on('pins', () => { const P = S.ST.msgs.filter(m => T.inCv(m, S.UI.cv) && m.pin && !m.th).reverse(); sheet('Tin đã ghim', `<div class="mmenu">${P.map(m => `<button data-a="jump" data-n="${m.n}">📌 <b>${esc(idName(m.by))}</b>: ${esc((m.txt || '').slice(0, 90))}</button>`).join('')}</div>`); });
on('sendMTh', async el => { const i = $('#thIn'); const x = i.value.trim(); if (!x) return; const th = el.dataset.th; S.UI.drafts[th] = ''; i.value = '';
  const n = +th.slice(2); const tmp = { n: 1e12, th, cv: S.UI.cv, by: MEID(), at: new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 16).replace('T', ' '), t: 'txt', txt: x }; S.ST.msgs.push(tmp); openTh(n); $('#thIn')?.focus();
  const r = await act('reply', { th, txt: x }); const k = S.ST.msgs.indexOf(tmp); if (k >= 0) S.ST.msgs.splice(k, 1); if (!r) { S.UI.drafts[th] = x; } if (S.UI.open && S.UI.open.k === 'm') openTh(n); paintMsgs(); });
/* nhấn giữ tin nhắn (điện thoại) → hiện ngay thanh cảm xúc + thao tác cạnh tin, không mở màn khác */
let LPAT = 0;
{ let tm = null, sx = 0, sy = 0;
  document.addEventListener('touchstart', e => { const b = e.target.closest('[data-lp]'); if (!b || e.target.closest('button,a,input,textarea')) return; const p = e.touches[0]; sx = p.clientX; sy = p.clientY;
    tm = setTimeout(() => { tm = null; b.classList.add('lpd'); setTimeout(() => b.classList.remove('lpd'), 250); if (navigator.vibrate) navigator.vibrate(15); LPAT = Date.now(); ctxMenu(b); }, 400); }, { passive: true });
  const stop = () => { if (tm) { clearTimeout(tm); tm = null; } };
  document.addEventListener('touchmove', e => { const p = e.touches[0]; if (Math.abs(p.clientX - sx) > 8 || Math.abs(p.clientY - sy) > 8) stop(); }, { passive: true });
  document.addEventListener('touchend', stop, { passive: true }); document.addEventListener('touchcancel', stop, { passive: true });
  document.addEventListener('contextmenu', e => { const b = e.target.closest('[data-lp]'); if (b && document.body.classList.contains('mob')) e.preventDefault(); }); }
function msg(m) {
  if (m.t === 'sys') return `<div class="sys">${linkify(m.txt)}</div>`;
  const me = m.by === MEID();
  if (m.t === 'ord' && (ord(m.oid) || {}).st === 'del') return `<div class="m sys"><span class="mu sm">🗑 Đơn ${esc(m.oid)} đã được sales xoá</span></div>`;
  if (m.t === 'ord') return `<div class="m ${me ? 'me' : ''}">${me ? '' : av(m.by)}${card(ord(m.oid) || { id: m.oid, lines: [], st: 'cancel', at: m.at, who: '', log: [] }, { thread: true })}</div>`;
  if (m.t === 'iss') return `<div class="m ${me ? 'me' : ''}">${me ? '' : av(m.by)}${issCard(m.iid)}</div>`;
  if (m.rec) return `<div class="m ${me ? 'me' : ''}" data-n="${m.n}">${me ? '' : av(m.by)}<div class="bw"><div class="bb rec"><p><i>${me ? 'Bạn' : esc(idName(m.by))} đã thu hồi tin nhắn</i></p><span class="t">${when(m.at)}</span></div></div></div>`;
  const atMe = !me && m.txt && atMine(m.txt);
  return `<div class="m ${me ? 'me' : ''}${m.pin ? ' pinned' : ''}" data-n="${m.n}">${me ? '' : av(m.by)}<div class="bw"><div class="bb${atMe ? ' atme' : ''}" ${m.tmp ? '' : `data-lp="${m.n}"`}>${me ? '' : `<span class="nm">${esc(idName(m.by))}</span>`}${m.to && !isSR() ? `<span class="to">→ ${esc(idName(m.to))}</span>` : ''}${m.pin ? '<span class="pn">📌</span>' : ''}<p>${linkify(m.txt)}</p>${m.ai ? aiBox(m) : ''}<span class="t">${when(m.at)}${m.tmp ? ' · <i class="snd">đang gửi…</i>' : ''}</span></div>
   ${m.tmp ? '' : rxRow(m) + thChip(m) + mtb(m)}</div></div>`;
}

/* ---------- 09/12 · AI mini: đơn nhận diện từ tin chat thường ---------- */
const lsTxt = L => Object.entries(L || {}).map(([k, q]) => `${esc(k)} <b>${fmt(q)}</b>`).join(' · ');
function aiBox(m) {
  const can = m.by === MEID() || isNPP() || !isSR();
  const rows = m.ai.map((d, i) => {
    if (d.no) return '';
    if (d.oid) { const o = ord(d.oid); const gone = d.undo || (o && (o.st === 'cancel' || o.st === 'del'));
      if (o && !gone) return card(o, { thread: true, ai: true }) + (o.via === 'ai' && (o.st === 'pend' || o.st === 'blk') && o.by === MEID() ? `<button class="lnk sm aiun" data-a="aiUndo" data-id="${esc(d.oid)}">🤖 AI nhận sai? Huỷ đơn này</button>` : '');
      return `<div class="aii ${gone ? 'off' : 'ok'}"><span class="aic">🤖</span><div><b>${gone ? 'Đã huỷ' : 'Đã lên đơn'} <button class="ref" data-a="open" data-id="${esc(d.oid)}">${esc(d.oid)}</button></b> · ${esc(o ? (o.out ? outName(o.out) : o.on || d.name) : d.name)}<div class="sm">${lsTxt(d.L)}${d.skip && d.skip.length ? ` <span class="red-t">· bỏ qua ${esc(d.skip.join(', '))}</span>` : ''}</div></div>
        ${!gone && o && o.via === 'ai' && (o.st === 'pend' || o.st === 'blk') && (o.by === MEID()) ? `<button class="lnk sm" data-a="aiUndo" data-id="${esc(d.oid)}">Nhận sai? Huỷ</button>` : ''}</div>`; }
    return `<div class="aii lo"><span class="aic">🤖</span><div><b>Có phải đơn?</b> ${esc(d.name || 'chưa rõ outlet')}<div class="sm">${lsTxt(d.L)}${d.skip && d.skip.length ? ` <span class="red-t">· chưa hiểu ${esc(d.skip.join(', '))}</span>` : ''}</div>
      ${can ? `<div class="aiq">${(d.cands || []).map(c => `<button data-a="aiPick" data-n="${m.n}" data-i="${i}" data-out="${esc(c[0])}">${esc(c[1])}<small>${esc(c[2] || c[0])}</small></button>`).join('')}${d.name ? `<button data-a="aiPick" data-n="${m.n}" data-i="${i}" data-out="" class="new">＋ Outlet mới “${esc(d.name)}”</button>` : ''}<button data-a="aiNo" data-n="${m.n}" data-i="${i}" class="no">Không phải đơn</button></div>` : '<div class="sm mu">chờ người gửi xác nhận</div>'}</div></div>`; }).join('');
  return rows ? `<div class="aib">${rows}</div>` : '';
}
on('aiPick', async el => { const r = await act('aiPick', { n: +el.dataset.n, i: +el.dataset.i, out: el.dataset.out }, x => 'Đã lên đơn ' + x.id); if (r) paintMsgs(); });
on('aiNo', async el => { const r = await act('aiNo', { n: +el.dataset.n, i: +el.dataset.i }); if (r) paintMsgs(); });
on('aiUndo', async el => { if (!confirm('Huỷ đơn ' + el.dataset.id + ' do AI nhận sai?')) return; const r = await act('aiUndo', { id: el.dataset.id }, 'Đã huỷ đơn'); if (r) paintMsgs(); });
/* xem trước khi gửi: gõ tin như bình thường, app cho biết sẽ thành đơn nào */
function aiPreview(v) {
  if (!canOrder() || !v.trim() || v.startsWith('/')) return '';
  const pool = isSR() ? S.OUTS.filter(o => o[3] === S.ME.who && !o[4]) : S.OUTS.filter(o => !o[4]);
  let D = []; try { D = SM.detect(v, pool, isSR() ? S.ME.who : null); } catch (_) { return ''; }
  if (!D.length) return '';
  return `<div class="aip"><span class="aic">🤖</span>${D.map(d => `<span class="pv ${d.conf === 'hi' && isSR() ? 'hi' : ''}"><b>${esc(d.conf === 'hi' && d.out ? (S.outById[d.out] || [])[1] || d.name : (d.name || '?'))}</b> ${Object.entries(d.L).map(([k, q]) => `${fmt(q)} ${k}`).join(', ')}${d.conf === 'hi' && isSR() ? ' ✓' : ' ?'}</span>`).join('')}<span class="mu sm">${D.some(d => d.conf === 'hi') && isSR() ? 'Gửi là tự lên đơn' : 'Gửi xong bấm xác nhận'}</span></div>`;
}

/* ---------- vấn đề ---------- */
function issCard(id) {
  const v = S.ST.issues.find(x => x.id === id); if (!v) return '';
  const can = isNPP() || v.owner === MEID() || v.by === MEID() || !isSR();
  const n = S.ST.msgs.filter(m => m.th === 'i:' + id).length;
  return `<article class="ic st-${v.st}"><header data-a="iss" data-id="${v.id}"><div><b>${esc(v.title)}</b><span class="mu">${esc(v.kind)} · ${esc(idName(v.owner))} · ${v.due ? 'hạn ' + (v.due === today() ? 'hôm nay' : dshort(v.due)) : 'không hạn'}</span></div><span class="tag ${v.st === 'done' ? 'green' : late(v) ? 'red' : 'amber'}">${T.IST[v.st]}</span></header>
   ${v.quote ? `<p class="q">“${esc(v.quote)}”</p>` : ''}${v.oid ? `<p class="q">Đơn <button class="ref" data-a="open" data-id="${esc(v.oid)}">${esc(v.oid)}</button></p>` : ''}<footer>${can && v.st === 'open' ? `<button class="btn s" data-a="setIss" data-id="${v.id}" data-s="doing">Nhận xử lý</button>` : ''}${can && v.st !== 'done' ? `<button class="btn s p" data-a="setIss" data-id="${v.id}" data-s="done">Đã xong</button>` : ''}<button class="lnk" data-a="iss" data-id="${v.id}">${n ? n + ' trao đổi' : 'Chi tiết'} ›</button></footer></article>`;
}
function openIss(id) {
  const v = S.ST.issues.find(x => x.id === id); if (!v) return; S.UI.open = { k: 'i', id };
  const R = S.ST.msgs.filter(m => m.th === 'i:' + id);
  sheet(`${esc(v.title)}<small>Vấn đề ${v.id} · ${esc(v.kind)} · tạo bởi ${esc(idName(v.by))}</small>`,
    `${issCard(id)}<h3>Trao đổi</h3><div class="thr">${R.map(m => `<div class="tm ${m.by === 'sys' ? 'sys' : ''}"><b>${esc(idName(m.by))}</b> <span class="mu sm">${when(m.at)}</span><p>${esc(m.txt)}</p></div>`).join('') || '<p class="mu">Chưa có trao đổi</p>'}</div>
     <div class="reply"><textarea id="thIn" rows="1" maxlength="2000" placeholder="Nhắn về vấn đề này…"></textarea><button class="btn p" data-a="sendIssTh" data-th="i:${id}">Gửi</button></div>`);
}
export function refreshIss() { const o = S.UI.open; if (o && o.k === 'm' && $('#sh').classList.contains('on')) { if ($('#sh .thr') && $('#thIn')) { const R = thOf(o.n), w = $('#sh .thr'); const h = thList(R); if (w.dataset.h !== String(R.length)) { w.innerHTML = h; w.dataset.h = R.length; w.lastElementChild?.scrollIntoView({ block: 'end' }); } } else openTh(o.n); return; } if (o && o.k === 'i' && $('#sh').classList.contains('on') && !$('#sh textarea:focus')) openIss(o.id); }
let ISF = {};
function issueForm(pre = {}) {
  ISF = { kind: pre.kind || 'Khác', due: '', quote: pre.quote || '', cv: pre.cv || S.UI.cv, oid: pre.oid || '' };
  const owners = ['npp', ...Object.keys(S.ST.users || {}), ...SRS().filter(p => convOf(p.k) === ISF.cv && (!isSR() || p.k === S.ME.who)).map(p => 'sr:' + p.k)];
  const t1 = new Date(Date.now() + 7 * 36e5 + 864e5).toISOString().slice(0, 10);
  sheet('Tạo vấn đề cần xử lý', `<div class="todo-box">👉 Ghi <b>việc cần xử lý</b> ở ô vàng, chọn loại và người xử lý → bấm <b>Tạo vấn đề</b></div><label class="lb">Việc cần xử lý<input id="iT" maxlength="200" value="${esc(pre.title || '')}" placeholder="VD: Outlet Út Ốc phản ánh giao trễ"></label>
   <div class="lb">Loại</div><div class="chips">${T.KINDS.map(k => `<button class="chip ${k === ISF.kind ? 'on' : ''}" data-a="isf" data-k="kind" data-v="${esc(k)}">${esc(k)}</button>`).join('')}</div>
   <label class="lb">Ai xử lý<select id="iO">${owners.map(o => `<option value="${esc(o)}" ${o === (pre.owner || 'npp') ? 'selected' : ''}>${esc(idName(o))}</option>`).join('')}</select></label>
   <div class="lb">Hạn</div><div class="chips">${[['', 'Không hạn'], [today(), 'Hôm nay'], [t1, 'Ngày mai']].map(([d, n]) => `<button class="chip ${d === ISF.due ? 'on' : ''}" data-a="isf" data-k="due" data-v="${d}">${n}</button>`).join('')}</div>
   ${ISF.quote ? `<p class="q">“${esc(ISF.quote)}”</p>` : ''}`,
    `<button class="btn" data-a="closeSheet">Thôi</button><button class="btn p" data-a="mkIssDo">Tạo vấn đề</button>`);
  $('#iT').focus();
}
on('isf', el => { ISF[el.dataset.k] = el.dataset.v; $$(`[data-a=isf][data-k=${el.dataset.k}]`).forEach(b => b.classList.toggle('on', b === el)); });
on('mkIssDo', async () => { const title = $('#iT').value.trim(); if (!title) { toast('Ghi việc cần xử lý'); return; } const r = await act('issue', { cv: ISF.cv, title, kind: ISF.kind, owner: $('#iO').value, due: ISF.due, rep: 'once', quote: ISF.quote, oid: ISF.oid }, x => 'Đã tạo vấn đề ' + x.id); if (r) closeSheet(); });
on('mkIss', el => { const m = S.ST.msgs.find(x => x.n === +el.dataset.n); if (m) issueForm({ title: m.txt.length > 80 ? m.txt.slice(0, 78) + '…' : m.txt, quote: `${idName(m.by)}: ${m.txt}`, owner: m.by === 'npp' ? Object.keys(S.ST.users || {})[0] : 'npp', cv: m.cv }); });
on('iss', el => openIss(el.dataset.id));
on('setIss', async el => { await act('setIssue', { id: el.dataset.id, s: el.dataset.s }, el.dataset.s === 'done' ? 'Đã xong' : 'Bạn đang xử lý'); refreshIss(); });
on('sendIssTh', async el => { const i = $('#thIn'); const x = i.value.trim(); if (!x) return; i.value = ''; await act('reply', { th: el.dataset.th, txt: x }); refreshIss(); });
on('cv', el => { S.UI.drafts[S.UI.cv] = $('#msgIn').value; S.UI.cv = el.dataset.cv; $('#msgIn').value = S.UI.drafts[S.UI.cv] || ''; $('#chat').classList.add('open'); S.UI.cvOpen = 1; paintList(); paintMsgs(); smartUI(); paintTo(); const ms = $('#ms'); ms.scrollTop = ms.scrollHeight; });
on('back', () => { $('#chat').classList.remove('open'); S.UI.cvOpen = 0; document.body.classList.remove('cvopen'); paintList(); });
on('plus', () => { const p = $('#smp'); p.innerHTML = `<div class="chs">${canOrder() ? '<button data-a="cmd">Lên đơn</button>' : ''}<button data-a="newIss">Tạo vấn đề</button></div>`; p.classList.add('on'); });
on('newIss', () => issueForm({ cv: S.UI.cv }));
on('issOrd', el => { const o = ord(el.dataset.id); if (!o) return; issueForm({ title: `Đơn ${o.id} · ${o.out ? outName(o.out) : o.on || ''}: `, oid: o.id, cv: convOf(o.who), kind: 'Giao hàng' }); });

/* ---------- gửi tin / lên đơn ---------- */
const CMD = /^\/\s*(l[eê]n\s*đ[oơ]n|len\s*don|ld)(\s|$)/i, FULL = '/lên đơn ';
on('sendMsg', sendMsg);
async function sendMsg() {
  const i = $('#msgIn'); const x = i.value.trim(); if (!x) return;
  if (canOrder() && CMD.test(x)) return smartGo(x);
  const cv = S.UI.cv; S.UI.drafts[cv] = ''; i.value = ''; grow(i); smartUI(); i.focus();
  /* 09/12 · tin hiện ngay (đang gửi), máy chủ xác nhận thì thay bằng tin thật; lỗi thì trả lại ô nhập */
  const p = { k: rid(), cv, txt: x, at: new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 16).replace('T', ' '), n0: Math.max(0, ...S.ST.msgs.map(m => m.n)) }; PEND.push(p); paintMsgs(true); paintList();
  const to = isSR() ? '' : ((S.UI.to || {})[cv] || '');
  try { await S.NET.act(Object.assign({ type: 'msg', cv, txt: x, rid: p.k }, to ? { to } : {})); p.ok = 1; await reload(); }
  catch (e) { toast(e.message, 'bad'); S.UI.drafts[cv] = x; if (S.UI.cv === cv && !i.value) i.value = x; }
  finally { PEND.splice(PEND.indexOf(p), 1); if ($('#ms')) { paintMsgs(); paintList(); } }
}
const PEND = [];
const grow = i => { i.style.height = 'auto'; i.style.height = Math.min(140, i.scrollHeight) + 'px'; };
/* outlet khớp nhất; NPP gõ tên SubD cũng nhận */
function best(g) {
  const nm = SM.norm(g.outlet); if (!nm) return { c: [], pick: null, who: null };
  if (isNPP()) { const p = S.ST.people.find(p => !p.g.startsWith('Team') && SM.norm(p.n) === nm); if (p) return { c: [], pick: null, who: p.k }; }
  const pk = (S.UI.pick || {})[nm]; const c = SM.outlets(g.outlet, isSR() ? S.OUTS.filter(o => o[3] === S.ME.who) : S.OUTS, isSR() ? S.ME.who : null, 6);   /* 09/12 · SR chỉ tìm outlet tuyến mình */
  const pick = pk && S.outById[pk] ? pk : c.length && (SM.norm(c[0][1]) === nm || c.length === 1) ? c[0][0] : null;
  return { c, pick, who: null };
}
function smartUI() {
  const i = $('#msgIn'), g = $('#gh'), p = $('#smp'); if (!i) return; const v = i.value; let ghost = '', chips = '', pv = '';
  const at = /(^|\s)@([^\s@]{0,20})$/.exec(v.slice(0, i.selectionEnd || v.length));
  if (at && !v.startsWith('/')) { const q = SM.norm(at[2]); const M = members(S.UI.cv).filter(x => !q || SM.norm(idName(x)).split(' ').some(w => w.startsWith(q)) || SM.norm(idName(x)).startsWith(q)).slice(0, 8);
    g.innerHTML = ''; if (M.length) { p.innerHTML = `<div class="chs">${M.map(x => `<button data-a="pickAt" data-v="${esc(x)}">@${esc(idName(x))}</button>`).join('')}</div>`; p.classList.add('on'); return; } }
  if (!canOrder() || !v.startsWith('/')) { g.innerHTML = ''; const ap = aiPreview(v); if (ap) { p.innerHTML = ap; p.classList.add('on'); } else if (!p.querySelector('[data-a=cmd],[data-a=newIss],[data-a=pickWho]')) { p.innerHTML = ''; p.classList.remove('on'); } return; }
  if (!CMD.test(v)) { const n = SM.norm(v.slice(1)); if ('len don'.startsWith(n) || 'ld'.startsWith(n)) { ghost = v.length < FULL.length ? FULL.slice(v.length).trimEnd() + ' [tên outlet] [số thùng] [SKU]' : ''; chips = `<button data-a="cmd">/lên đơn</button><span class="mu sm">Tab để chọn</span>`; } }
  else {
    const body = v.replace(CMD, ''), sp = /\s$/.test(v); const G = SM.parse(body); const L = G[G.length - 1];
    if (!body.trim()) ghost = (sp ? '' : ' ') + '[tên outlet] [số thùng] [SKU]';
    else if (!L || !L.lines.length) { ghost = sp ? '[số thùng] [SKU]' : ''; const b = L ? best(L) : { c: [] }; chips = b.c.map(o => o[4] ? `<button class="x19" data-a="o19" data-v="${esc(o[0])}"><b>${esc(o[1])}</b> <small>NPP ${esc(o[4])} · không lên qua TG3</small></button>` : `<button data-a="pickOut" data-v="${esc(o[0])}"><b>${esc(o[1])}</b> <small>${esc(o[2])}</small></button>`).join(''); }
    else { const w = L.lines[L.lines.length - 1].words.trim(); ghost = sp ? (w ? '[số thùng] [SKU] … Enter là gửi' : '') : ''; if (!w && !sp) ghost = ' [SKU] (ken lùn, tiger bạc, lmc…)';
      chips = SM.skus(w).map(k => `<button data-a="pickSku" data-v="${k}"><b>${k}</b> <small>${esc(SM.LABEL[k])}</small></button>`).join(''); }
    pv = G.filter(x => x.lines.length).map(x => { const b = best(x); const nm = b.who ? pn(b.who) : b.pick ? outName(b.pick) : x.name || x.outlet;
      return `<span class="pv"><b>${esc(nm || 'chưa có outlet')}</b>${x.lines.map(l => l.sku ? ` ${fmt(l.q)} ${l.sku}` : ` <s>${fmt(l.q)} ?</s>`).join(',')}</span>`; }).join('');
  }
  g.innerHTML = esc(v) + (ghost ? `<i>${esc(ghost)}</i>` : '');
  p.innerHTML = (pv ? `<div class="pvr">${pv}</div>` : '') + (chips ? `<div class="chs">${chips}</div>` : ''); p.classList.toggle('on', !!(pv || chips));
}
on('pickAt', el => { const i = $('#msgIn'); const v = i.value, e = i.selectionEnd || v.length; const pre = v.slice(0, e).replace(/@([^\s@]{0,20})$/, '@' + idName(el.dataset.v) + ' '); const nv = pre + v.slice(e); i.value = nv; S.UI.drafts[S.UI.cv] = nv; i.focus(); i.setSelectionRange(pre.length, pre.length); grow(i); $('#smp').innerHTML = ''; $('#smp').classList.remove('on'); ; if (!isSR() && String(el.dataset.v).startsWith('sr:')) { S.UI.to = S.UI.to || {}; S.UI.to[S.UI.cv] = el.dataset.v; const t = $('#tor'); if (t) t.dataset.sig = ''; paintTo(); } });
function setIn(v) { const i = $('#msgIn'); i.value = v; S.UI.drafts[S.UI.cv] = v; i.focus(); i.setSelectionRange(v.length, v.length); grow(i); smartUI(); }
on('cmd', () => setIn(FULL));
on('o19', el => { const o = S.outById[el.dataset.v]; if (o) toast(o[1] + ' thuộc NPP ' + o[4] + ' · lên đơn với NPP ' + o[4] + ', không qua TG3', 'bad'); });
on('pickOut', el => { const o = S.outById[el.dataset.v]; if (!o) return; const v = $('#msgIn').value; S.UI.pick = S.UI.pick || {}; S.UI.pick[SM.norm(o[1])] = o[0];
  const k = v.lastIndexOf('\n'); const head = k >= 0 ? v.slice(0, k + 1) : ''; let line = k >= 0 ? v.slice(k + 1) : v; let pre = '';
  if (k < 0) { const m = line.match(CMD); pre = line.slice(0, m.index + m[0].length).trimEnd() + ' '; line = line.slice(pre.length); }
  const num = (line.match(/^\s*\d+\s*[.)]\s*/) || [''])[0]; setIn(head + pre + num + o[1] + ' '); });
on('pickSku', el => { const code = el.dataset.v, v = $('#msgIn').value; const re = /(^|\s)(\d+)\s*(th|t|thùng|thung)?(?=\s|$)/gi; let m, last = null;
  while ((m = re.exec(v))) { const after = v.slice(m.index + m[0].length).trimStart(); const before = SM.norm(v.slice(0, m.index)).split(' ').pop() || '';
    if (/^(ml|cl|k)\b/i.test(after)) continue; if (!m[3] && ['25', '33', '250', '330', '355'].includes(m[2]) && (SM.ALIAS[before] || SM.CODE[before] || before === 'ru')) continue; last = m; }
  setIn(last ? v.slice(0, last.index + last[0].length) + ' ' + code + ' ' : v.trimEnd() + ' ' + code + ' '); });
let pending = null;
async function smartGo(x, whoPick) {
  const G = SM.parse(x.replace(CMD, '')); const skip = [];
  const L = G.map(g => { const b = best(g); const o = b.pick ? S.outById[b.pick] : null; const ls = {};
    for (const l of g.lines) { if (!l.sku) { skip.push(`${fmt(l.q)} ${l.words.trim()}${l.miss && l.miss.includes('không có') ? ' (NPP không có)' : ''}`); continue; } ls[l.sku] = (ls[l.sku] || 0) + l.q; }
    return { rid: 'sm' + rid(), raw: g.raw.trim(), out: b.pick || '', on: b.pick || b.who ? '' : (g.name || g.outlet), who: b.who || (isSR() ? S.ME.who : (o && o[3]) || whoPick || ''), ph: g.ph || (b.pick ? (S.ST.phones || {})[b.pick] || '' : ''), ls, sub: !!b.who }; })
    .filter(g => Object.keys(g.ls).length);
  const x19 = L.map(g => g.out && S.outById[g.out]).find(o => o && o[4]); if (x19) { toast(x19[1] + ' thuộc NPP ' + x19[4] + ', không lên đơn qua TG3', 'bad'); return; }
  if (!L.length) { toast('Chưa hiểu SKU nào. Gõ: /lên đơn [outlet] [số thùng] [SKU]'); return; }
  if (L.some(g => !g.out && !g.on && !g.sub)) { toast('Thiếu tên outlet'); return; }
  if (L.some(g => !g.who)) { pending = x; const p = $('#smp'); p.innerHTML = `<div class="chs"><span class="mu sm">Đơn của SR nào?</span>${SRS().map(s => `<button data-a="pickWho" data-v="${esc(s.k)}">${esc(s.n)}</button>`).join('')}</div>`; p.classList.add('on'); return; }
  const cv = S.UI.cv, i = $('#msgIn'); S.UI.drafts[cv] = ''; i.value = ''; grow(i); pending = null; $('#smp').innerHTML = ''; smartUI();
  const ids = [];
  for (let k = 0; k < L.length; k++) { const g = L[k]; const r = await act('place', { who: g.who, out: g.out, on: g.on, ph: g.ph, lines: g.ls, note: g.raw, via: 'cmd', rid: g.rid });
    if (!r) { const t = '/lên đơn ' + L.slice(k).map(z => z.raw).join('\n'); S.UI.drafts[cv] = t; if (S.UI.cv === cv) { i.value = t; smartUI(); } return; } ids.push(r.id); }
  const bad = ids.map(ord).filter(o => o && o.st === 'blk').length;
  toast((ids.length > 1 ? `Đã lên ${ids.length} đơn` : 'Đã lên đơn ' + ids[0]) + (bad ? ` · ${bad} đơn bị chặn` : '') + (skip.length ? ` · bỏ qua: ${skip.join(', ')}` : ''), bad ? 'bad' : 'ok');
}
on('pickWho', el => { if (pending) smartGo(pending, el.dataset.v); });

document.addEventListener('input', e => { if (e.target.id === 'msgIn') { S.UI.drafts[S.UI.cv] = e.target.value; grow(e.target); smartUI(); } if (e.target.id === 'thIn') grow(e.target); });
document.addEventListener('keydown', e => {
  const t = e.target; if (t.id !== 'msgIn' && t.id !== 'thIn') return;
  if (e.key === 'Tab' && !e.shiftKey && t.id === 'msgIn') { const b = $('#smp .chs button'); if (b) { e.preventDefault(); b.click(); } return; }
  /* 09/12 · điện thoại (màn cảm ứng): Enter = xuống dòng, bấm nút Gửi mới gửi. Máy tính: Enter gửi, Shift+Enter xuống dòng */
  if (e.key === 'Enter' && (document.body.classList.contains('mob') || matchMedia('(pointer:coarse)').matches)) return;
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (t.id === 'msgIn') sendMsg(); else $('#sh [data-a=sendTh],#sh [data-a=sendIssTh],#sh [data-a=sendMTh]')?.click(); }
});
export function refreshChat() { if (!$('#chat')) return; paintList(); paintMsgs(); }
/* thanh cảm xúc: nếu bên cạnh không đủ chỗ thì nổi lên góc trên tin nhắn */
document.addEventListener('mouseover', e => { const w = e.target.closest && e.target.closest('#ms .bw'); if (!w || w.dataset.mq) return; w.dataset.mq = 1; const ms = document.getElementById('ms'); if (!ms) return;
  const r = w.getBoundingClientRect(), R = ms.getBoundingClientRect(), me = !!w.closest('.m.me'); const room = me ? r.left - R.left : R.right - r.right; w.classList.toggle('mtop', room < 175); });

/* 09/12 · anh Thịnh: bấm vào (hoặc nhấn giữ) tin nhắn thì hiện thanh cảm xúc ngay cạnh tin, bấm chỗ khác thì ẩn */
function showBar(bb) { const w = bb.closest('.bw'); if (!w) return; const on = w.classList.contains('act'); document.querySelectorAll('#ms .bw.act').forEach(x => x.classList.remove('act')); S.UI.barN = 0; if (on) return;
  const ms = document.getElementById('ms'), r = w.getBoundingClientRect(), R = ms.getBoundingClientRect(), me = !!w.closest('.m.me'); w.classList.toggle('mtop', (me ? r.left - R.left : R.right - r.right) < 175); w.classList.toggle('mbot', r.top - R.top < 120 && (w.classList.contains('mtop') || document.body.classList.contains('mob'))); w.classList.add('act'); S.UI.barN = +w.closest('.m').dataset.n; S.UI.barTop = w.classList.contains('mtop'); }
document.addEventListener('click', e => { const t = e.target; if (!t.closest) return;
  if (t.closest('.mtb')) { setTimeout(() => { S.UI.barN = 0; document.querySelectorAll('#ms .bw.act').forEach(x => x.classList.remove('act')); }, 0); return; }
  const bb = t.closest('#ms [data-lp]'); if (bb && !t.closest('button,a,input,textarea,.aib')) { if (Date.now() - LPAT < 700) return; if (String(getSelection() || '').length) return; if (isTouch()) ctxMenu(bb); else showBar(bb); return; }
  S.UI.barN = 0; document.querySelectorAll('#ms .bw.act').forEach(x => x.classList.remove('act')); });

/* 09/12 · kiểu Telegram (điện thoại): nhấn giữ tin → nền tối, tin nổi lên, hàng cảm xúc phía trên, danh sách thao tác phía dưới */
const isTouch = () => document.body.classList.contains('mob') || matchMedia('(pointer:coarse)').matches;
const SV = p => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const ICX = { reply: SV('<path d="M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11z"/>'), copy: SV('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>'),
  pin: SV('<path d="M9 3h6l-1 6 4 4H6l4-4z"/><path d="M12 13v8"/>'), iss: SV('<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>'), at: SV('<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>'),
  del: SV('<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15M10 11v6M14 11v6"/>') };
function ctxMenu(bb) { const n = +bb.dataset.lp; const m = S.ST.msgs.find(x => x.n === n); if (!m) return; closeCtx(true);
  const me = m.by === MEID(), canRec = (me || (!isSR() && !isNPP())) && !(m.ai || []).some(d => d.oid);
  const items = [['mth', 'reply', 'Trả lời'], ['mcopy', 'copy', 'Sao chép'], ['pin', 'pin', m.pin ? 'Bỏ ghim' : 'Ghim'], ['mkIss', 'iss', 'Tạo vấn đề'], ...(!me && m.by !== 'sys' ? [['matReply', 'at', 'Nhắc ' + idName(m.by)]] : []), ...(canRec ? [['recall', 'del', 'Thu hồi', 'r']] : [])];
  const r = bb.getBoundingClientRect(), W = innerWidth, Hh = innerHeight, RH = 46, MH = items.length * 41 + 10, G = 6;
  /* tin nằm yên tại chỗ: cảm xúc trên + menu dưới; thiếu chỗ dưới thì menu lên trên, cảm xúc xuống dưới; chỉ dời tin khi cả hai đều không đủ */
  let top = r.top, h = r.height, flip = false; const up = r.top - 12, dn = Hh - 12 - r.bottom;
  if (up >= RH + G && dn >= MH + G) flip = false; else if (up >= MH + G && dn >= RH + G) flip = true;
  else { const maxH = Hh - RH - MH - G * 4; if (h > maxH) h = Math.max(80, maxH); if (top - RH - G < 12) top = 12 + RH + G; if (top + h + G + MH > Hh - 12) top = Math.max(12 + RH + G, Hh - 12 - MH - G - h); }
  const rTop = flip ? top + h + G : top - RH - G, mTop = flip ? top - G - MH : top + h + G;
  const right = me, x = right ? W - r.right : r.left;
  const el = document.createElement('div'); el.id = 'mctx'; el.innerHTML = `<div class="mcv" data-x="1"></div>
   <div class="mcr" style="top:${rTop}px;${right ? 'right' : 'left'}:${Math.max(8, Math.min(x, W - 270))}px">${RX.map(e => `<button data-cx="react" data-e="${e}" class="${((m.rx || {})[e] || []).includes(MEID()) ? 'on' : ''}">${e}</button>`).join('')}</div>
   <div class="mcb ${me ? 'me' : ''}" style="top:${top}px;${right ? 'right' : 'left'}:${x}px;width:${r.width}px;max-height:${h}px">${bb.outerHTML.replace(/data-lp="\d+"/, '')}</div>
   <div class="mcm ${flip ? 'up' : ''}" style="top:${mTop}px;${right ? 'right' : 'left'}:${Math.max(8, Math.min(x, W - 210))}px">${items.map(([a, ic, t, c]) => `<button data-cx="${a}" class="${c || ''}">${ICX[ic]}<span>${esc(t)}</span></button>`).join('')}</div>`;
  el.dataset.n = n; document.body.append(el); requestAnimationFrame(() => el.classList.add('on'));
}
function closeCtx(now) { const el = document.getElementById('mctx'); if (!el) return; if (now) { el.remove(); return; } el.classList.remove('on'); setTimeout(() => el.remove(), 140); }
document.addEventListener('click', async e => { const el = document.getElementById('mctx'); if (!el || !el.contains(e.target)) return; e.stopPropagation(); e.preventDefault();
  if (Date.now() - LPAT < 500) return; const b = e.target.closest('[data-cx]'); const n = +el.dataset.n; if (!b) { closeCtx(); return; }
  const a = b.dataset.cx; closeCtx();
  if (a === 'recall') { if (!confirm('Thu hồi tin nhắn này? Mọi người sẽ thấy "đã thu hồi".')) return; const r = await act('recall', { n }, 'Đã thu hồi'); if (r) paintMsgs(); return; }
  const f = A[a]; if (f) f({ dataset: { n: String(n), e: b.dataset.e || '' } }); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeCtx(); });
