/* Chat: nhóm, tin nhắn, thẻ đơn, vấn đề, lệnh /lên đơn (gõ như nhắn tin, Enter là gửi). */
import { reload } from './core.js?v=202612090717';
import { S, T, SM, esc, fmt, when, dshort, today, $, $$, isSR, isNPP, canOrder, MEID, pn, idName, convOf, myConvs, SRS, outName, ord, act, on, toast, sheet, closeSheet, rid } from './core.js?v=202612090717';
import { card } from './card.js?v=202612090717';

/* 09/12 · ẩn thông báo hệ thống về đơn (duyệt/báo key/đã key…) và đơn đã xoá: thẻ đơn đã hiện trạng thái */
/* 09/12 · đơn AI tự lên: thẻ đơn nằm luôn trong tin nhắn gốc, ẩn thẻ đơn rời cho đỡ rối */
let AIK = null, AIL = -1, AIO = new Set(); const aiO = () => { const M = S.ST.msgs; if (AIK !== M || AIL !== M.length) { AIK = M; AIL = M.length; AIO = new Set(); for (const m of M) if (m.ai) for (const d of m.ai) if (d.oid) AIO.add(d.oid); } return AIO; };
const vis = m => !(m.t === 'sys' && m.oid) && !(m.t === 'ord' && ((ord(m.oid) || {}).st === 'del' || aiO().has(m.oid)));
const seenOf = cv => ((S.ST.seen || {})[MEID()] || {})[cv] || 0;
export const unread = cv => S.ST.msgs.filter(m => m.cv === cv && !m.th && vis(m) && m.n > seenOf(cv) && m.by !== MEID()).length;
export const unreadAll = () => myConvs().reduce((a, c) => a + unread(c.id), 0);
function markSeen(cv) { const n = Math.max(0, ...S.ST.msgs.filter(m => m.cv === cv && !m.th).map(m => m.n)); if (n > seenOf(cv)) { S.ST.seen[MEID()] = S.ST.seen[MEID()] || {}; S.ST.seen[MEID()][cv] = n; S.NET.act({ type: 'seen', cv, n, rid: rid() }).catch(() => {}); } }
const myIssues = () => S.ST.issues.filter(v => myConvs().some(c => c.id === v.cv));
const late = v => v.due && v.st !== 'done' && v.due < today();
const AV = ['#0B8137', '#2f6fb5', '#a35f00', '#7b3fa0', '#c4122f', '#00808a', '#5b6d61', '#b0457a'];
const col = id => id === 'npp' ? '#a35f00' : id.startsWith('ss:') ? '#0B8137' : AV[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % AV.length];
const ini = n => String(n).split(/[\s·]+/).filter(Boolean).slice(-2).map(w => w[0]).join('').toUpperCase();
const av = id => `<span class="av" style="background:${col(id)}">${esc(ini(idName(id)))}</span>`;
const CVC = { all: ['#0B8137', 'TG3'], tt: ['#2f6fb5', 'TT'], td: ['#7b3fa0', 'TĐ'] };

/* ---------- khung chat (dựng 1 lần, sau đó chỉ cập nhật danh sách) ---------- */
export function viewChat(main) {
  if (!myConvs().some(c => c.id === S.UI.cv)) S.UI.cv = isSR() ? convOf(S.ME.who) : 'all';
  if (!$('#chat', main)) {
    main.innerHTML = `<div class="chat" id="chat"><nav class="cvl" id="cvl"></nav>
     <section class="cm"><header class="cmh" id="cmh"></header><div class="ms" id="ms"></div>
      <div class="cp"><div class="smp" id="smp"></div>
       <div class="cpr"><button class="plus" data-a="plus" aria-label="Thêm">+</button>
        <div class="tw"><div class="gh" id="gh" aria-hidden="true"></div><textarea id="msgIn" rows="1" maxlength="2000"></textarea></div>
        <button class="send" data-a="sendMsg" aria-label="Gửi"><svg viewBox="0 0 24 24"><path d="M3 20l18-8L3 4v6l12 2-12 2z"/></svg></button></div></div></section></div>`;
    $('#msgIn').value = S.UI.drafts[S.UI.cv] || '';
    if (S.UI.cvOpen) $('#chat').classList.add('open');
  }
  paintList(); paintMsgs(); smartUI();
}
function paintList() {
  const cv = S.UI.cv;
  $('#cvl').innerHTML = `<h4>Nhóm</h4>${myConvs().map(c => { const L = S.ST.msgs.filter(m => m.cv === c.id && !m.th && vis(m)); const m = L[L.length - 1]; const u = unread(c.id);
    return `<button class="cv ${c.id === cv ? 'on' : ''}" data-a="cv" data-cv="${c.id}"><span class="av g" style="background:${CVC[c.id][0]}">${CVC[c.id][1]}</span><span class="ct"><b>${esc(c.n)}</b><span>${m ? esc(prev(m)) : ''}</span></span>${u ? `<i class="un">${u}</i>` : ''}</button>`; }).join('')}
   <h4>Vấn đề đang mở</h4>${myIssues().filter(v => v.st !== 'done').map(v => `<button class="cv" data-a="iss" data-id="${v.id}"><span class="av g" style="background:${late(v) ? '#c4122f' : '#a35f00'}">!</span><span class="ct"><b>${esc(v.title)}</b><span>${esc(idName(v.owner))} · ${v.due ? (v.due === today() ? 'hôm nay' : dshort(v.due)) : 'không hạn'}</span></span></button>`).join('') || '<p class="mu pad">Không có</p>'}`;
  const C = T.CONVS.find(c => c.id === cv);
  const cc = CVC[cv] || ['#0B8137', '?'], mem = S.ST.msgs.filter(m => m.cv === cv && !m.th).length;
  $('#cmh').innerHTML = `<button class="bk" data-a="back" aria-label="Quay lại"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><span class="av g" style="background:${cc[0]}">${cc[1]}</span><div class="ct"><b>${esc(C.n)}</b><span>${esc(C.d || '')}</span></div><button class="plus2" data-a="newIss" title="Tạo vấn đề">! Vấn đề</button>`;
  document.body.classList.toggle('cvopen', $('#chat').classList.contains('open'));
  $('#msgIn').placeholder = canOrder() ? (document.body.classList.contains('mob') ? 'Nhắn tin · /lên đơn' : 'Nhắn tin · gõ /lên đơn để lên đơn') : 'Nhắn ' + C.n + '…';
}
function prev(m) { if (m.t === 'ord') { const o = ord(m.oid); return `${idName(m.by)}: đơn ${m.oid}${o ? ' · ' + (o.out ? outName(o.out) : o.on || '') : ''}`; } if (m.t === 'iss') return 'Vấn đề mới'; return (m.by === 'sys' ? '' : idName(m.by) + ': ') + m.txt; }
function paintMsgs(force) {
  const ms = $('#ms'); const cv = S.UI.cv;
  const atBottom = force || ms.scrollHeight - ms.scrollTop - ms.clientHeight < 120 || ms.dataset.cv !== cv; const keep = ms.scrollTop;
  const pd = PEND.filter(p => p.cv === cv && !S.ST.msgs.some(m => m.n > p.n0 && m.by === MEID() && m.txt === p.txt)).map(p => ({ n: 0, cv, at: p.at, by: MEID(), t: 'msg', txt: p.txt, tmp: 1 }));
  let d0 = ''; const L = S.ST.msgs.filter(m => m.cv === cv && !m.th && vis(m)).concat(pd);
  ms.innerHTML = L.map(m => { let h = ''; const d = m.at.slice(0, 10); if (d !== d0) { d0 = d; h = `<div class="day">${d === today() ? 'Hôm nay' : dshort(d)}</div>`; } return h + msg(m); }).join('') || '<div class="empty">Chưa có tin nhắn</div>';
  ms.dataset.cv = cv; ms.scrollTop = atBottom ? ms.scrollHeight : keep; markSeen(cv);
}
const linkify = t => esc(t).replace(/\b(DH-\d{4}-\d{3,})\b/g, '<button class="ref" data-a="open" data-id="$1">$1</button>');
function msg(m) {
  if (m.t === 'sys') return `<div class="sys">${linkify(m.txt)}</div>`;
  const me = m.by === MEID();
  if (m.t === 'ord' && (ord(m.oid) || {}).st === 'del') return `<div class="m sys"><span class="mu sm">🗑 Đơn ${esc(m.oid)} đã được sales xoá</span></div>`;
  if (m.t === 'ord') return `<div class="m ${me ? 'me' : ''}">${me ? '' : av(m.by)}${card(ord(m.oid) || { id: m.oid, lines: [], st: 'cancel', at: m.at, who: '', log: [] }, { thread: true })}</div>`;
  if (m.t === 'iss') return `<div class="m ${me ? 'me' : ''}">${me ? '' : av(m.by)}${issCard(m.iid)}</div>`;
  return `<div class="m ${me ? 'me' : ''}">${me ? '' : av(m.by)}<div class="bb">${me ? '' : `<span class="nm">${esc(idName(m.by))}</span>`}<p>${linkify(m.txt)}</p>${m.ai ? aiBox(m) : ''}<span class="t">${when(m.at)}${m.tmp ? ' · <i class="snd">đang gửi…</i>' : `<button class="lnk sm" data-a="mkIss" data-n="${m.n}" title="Tạo vấn đề cần xử lý">! vấn đề</button>`}</span></div></div>`;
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
export function refreshIss() { const o = S.UI.open; if (o && o.k === 'i' && $('#sh').classList.contains('on') && !$('#sh textarea:focus')) openIss(o.id); }
let ISF = {};
function issueForm(pre = {}) {
  ISF = { kind: pre.kind || 'Khác', due: '', quote: pre.quote || '', cv: pre.cv || S.UI.cv, oid: pre.oid || '' };
  const owners = ['npp', ...Object.keys(S.ST.users || {}), ...SRS().filter(p => ISF.cv === 'all' || convOf(p.k) === ISF.cv).map(p => 'sr:' + p.k)];
  const t1 = new Date(Date.now() + 7 * 36e5 + 864e5).toISOString().slice(0, 10);
  sheet('Tạo vấn đề cần xử lý', `<label class="lb">Việc cần xử lý<input id="iT" maxlength="200" value="${esc(pre.title || '')}" placeholder="VD: Outlet Út Ốc phản ánh giao trễ"></label>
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
on('cv', el => { S.UI.drafts[S.UI.cv] = $('#msgIn').value; S.UI.cv = el.dataset.cv; $('#msgIn').value = S.UI.drafts[S.UI.cv] || ''; $('#chat').classList.add('open'); S.UI.cvOpen = 1; paintList(); paintMsgs(); smartUI(); const ms = $('#ms'); ms.scrollTop = ms.scrollHeight; });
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
  try { await S.NET.act({ type: 'msg', cv, txt: x, rid: p.k }); p.ok = 1; await reload(); }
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
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (t.id === 'msgIn') sendMsg(); else $('#sh [data-a=sendTh],#sh [data-a=sendIssTh]')?.click(); }
});
export function refreshChat() { if (!$('#chat')) return; paintList(); paintMsgs(); }
