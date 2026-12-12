/* Thẻ đơn (dùng ở chat, bảng đơn, đơn của tôi) + chi tiết đơn + mọi thao tác xử lý đơn (chỉ NPP). */
import { S, T, esc, fmt, when, dshort, isNPP, isSR, isSS, phases, lastNote, pn, idName, outOf, phOf, qty, keyN, ord, stTag, check, isFree, act, on, sheet, closeSheet, $, $$, convOf, toast, rerender } from './core.js?v=202612120550';

const tel = p => p ? `<a class="tel" href="tel:${esc(p)}">☎ ${esc(p)}</a>` : '';

export function finLine(o) {
  const f = T.fin(o); const part = (m, lab) => { const e = Object.entries(m); return e.length ? ` · <span class="amber-t">${lab} ${e.map(([k, q]) => (k === '?' ? '' : esc(k) + ' ') + fmt(q)).join(', ')}</span>` : ''; };
  const cls = o.st === 'ok' ? 'green-t' : o.st === 'pend' ? 'amber-t' : o.st === 'cancel' ? '' : 'red-t';
  return `<div class="fin">Tình trạng: <b class="${cls}">${f.t}</b>${o.st === 'rej' && o.why ? ' · ' + esc(o.why) : ''}${part(f.ret, 'Trả')}${part(f.short, 'Giao thiếu')}${o.st === 'ok' ? ` · <span class="${o.keyed ? 'green-t' : 'amber-t'}">Key ${keyN(o)}/${o.lines.length}</span>` : ''}</div>`;
}
/* 09/12 · Key: NPP bấm "Báo key" → sales chủ đơn mới thấy nút Key → sales bấm → NPP thấy Đã key */
const canKey = o => !o.other && o.st === 'ok' && (o.kreq || o.keyed) && ((isSR() && o.who === S.ME.who) || isSS());
function keyCell(o, l) {
  if (l.k) return canKey(o) ? `<button class="key on" data-a="key" data-id="${o.id}" data-sku="${esc(l.sku)}" data-v="0" title="Bấm để bỏ key">✓ ${esc(l.k.slice(11, 16))}</button>` : `<span class="key on">✓ ${esc(l.k.slice(11, 16))}</span>`;
  if (o.st !== 'ok') return '<span class="mu">—</span>';
  if (!o.kreq) return '<span class="mu">chờ NPP báo</span>';
  return canKey(o) ? `<button class="key" data-a="key" data-id="${o.id}" data-sku="${esc(l.sku)}" data-v="1">Key</button>` : '<span class="amber-t">sales chưa key</span>';
}
/* 09/12 · 4 nút cố định cho NPP: Duyệt · Key · Trả hàng · Note (nút nào chưa tới bước thì mờ, không nhảy chỗ). SS: Note. SR chủ đơn: gửi lại đơn bị chặn. */
/* 12/12 · anh Thịnh: SS thao tác như sales (sửa đơn, huỷ, gửi lại, xoá, key xong) trên mọi đơn của team + Note; việc của NPP thì SS không có */
const own = o => (isSR() && o.who === S.ME.who) || isSS();
export function actions(o, big) {
  if (o.other) return '';
  /* 12/12 · data-s = ô cố định của nút trong bảng (1 Duyệt · 2 Sửa · 3 Từ chối/Huỷ · 4 Báo key/Key · 5 Trả hàng · 6 Note) → các nút thẳng cột */
  const SL = (a, m, c) => ({ approve: 1, kreq: 4, key: 4, resend: 4, cancelOrd: 3, delOrd: 3 })[a] || ({ edit: 2, sredit: 2, rej: 3, ret: 5, note: 6 })[m] || (c === 'done' || c === 'wait' ? 4 : 0);
  const B = (a, t, c, x = '') => { const i = t.indexOf(' '); const ic = i > 0 && i < 4 ? t.slice(0, i) : '', lb = ic ? t.slice(i + 1) : t;
    return `<button class="btn ab ${c || ''}" data-a="${a}" data-id="${o.id}" data-s="${SL(a, (x.match(/data-m="(\w+)"/) || [])[1], c)}" title="${esc(lb)}" ${x}>${ic ? `<i class="bi">${ic}</i>` : ''}<span class="bl">${lb}</span></button>`; };
  const nn = (o.notes || []).length; const nt = B('open', '📝 Note', 'nt', 'data-m="note"').replace('</button>', nn ? `<b class="bc">${nn}</b></button>` : '</button>');
  let L = [];
  /* 12/12 · đã key xong = đơn xong hết: các nút thao tác xám nhạt (không bấm được), chỉ còn Trả hàng (NPP) và Note */
  if (o.st === 'ok' && o.keyed) { const D = t => `<button class="btn ab off" disabled tabindex="-1" data-s="${({ 'Duyệt': 1, 'Sửa': 2, 'Sửa đơn': 2, 'Từ chối': 3, 'Huỷ đơn': 3, 'Báo key': 4, 'Đã key': 4 })[t] || 0}"><span class="bl">${t}</span></button>`;
    /* 12/12 · anh Thịnh: đã key = xong → hiện "✓ Đã key" màu xanh (không còn nút xám với sales) */
    const OK = `<button class="btn ab done keyok" data-a="open" data-id="${o.id}" data-s="1" title="Đơn đã key xong"><i class="bi">✓</i><span class="bl">Xong</span></button>`;
    if (isNPP()) L = [OK, B('open', '↩ Trả hàng', 'r', 'data-m="ret"'), nt];
    else if (own(o)) L = [OK, ...(isSS() ? [nt] : [])];
    return L.length ? `<div class="act4 n${L.length}">${L.join('')}</div>` : ''; }
  if (isNPP()) {
    if (o.st === 'pend') L = [B('approve', '✓ Duyệt', 'g'), B('open', '✎ Sửa', '', 'data-m="edit"'), B('open', '✕ Từ chối', 'r', 'data-m="rej"'), nt];
    else if (o.st === 'ok') L = [o.keyed ? B('open', '✓ Sales đã key', 'done') : o.kreq ? B('open', '⏳ Chờ sales key', 'wait') : B('kreq', '🔑 Báo key', 'g'), B('open', '↩ Trả hàng', '', 'data-m="ret"'), nt];
    else if (o.st === 'blk' && !o.re) L = [B('approve', '✓ Duyệt', 'g'), B('open', '✎ Sửa', '', 'data-m="edit"'), B('open', '✕ Từ chối', 'r', 'data-m="rej"'), ...(big ? [B('resend', '↻ Gửi lại', '', 'title="Gửi lại mức còn lại"')] : []), nt];   /* 12/12 · thẻ trong chat giữ 4 nút như mẫu; Gửi lại nằm trong chi tiết đơn */
    else if (o.st === 'blk' || o.st === 'rej') L = [o.re ? B('open', '↻ Đã gửi lại · ' + o.re, 'done') : B('resend', '↻ Gửi lại mức còn lại', 'g'), nt];
    else L = [nt];
  } else if ((o.st === 'blk' || o.st === 'rej') && own(o)) L = o.re ? [B('open', '↻ NPP đã gửi lại · ' + o.re, 'done'), B('delOrd', '🗑 Xoá đơn', 'r')] : [B('open', '✎ Sửa đơn', 'g', 'data-m="sredit"'), B('resend', '↻ Gửi lại', '', 'title="Gửi lại mức còn lại"'), B('delOrd', '🗑 Xoá', 'r')];
  else if (o.st === 'pend' && own(o)) L = [B('open', '✎ Sửa đơn', '', 'data-m="sredit"'), B('cancelOrd', '✕ Huỷ đơn', 'r')];
  else if (o.st === 'ok' && own(o) && o.kreq) L = [o.keyed ? B('open', '✓ Đã key', 'done') : B('key', '⌨ Key xong', 'g', 'data-sku="*" data-v="1"')];
  if (isSS()) L.push(nt);
  return L.length ? `<div class="act4 n${L.length}">${L.join('')}</div>` : '';
}
const noteLine = o => { const n = lastNote(o); return n ? `<div class="nline">📝 <b>${esc(idName(n.by))}</b> <span class="mu sm">${when(n.at)}</span> · ${esc(n.txt)}${o.notes.length > 1 ? ` <span class="mu sm">(+${o.notes.length - 1})</span>` : ''}</div>` : ''; };
export { noteLine };
/* 12/12 · thẻ đơn trong chat theo mẫu anh Thịnh (gọn, ít màu):
   66301656
   PHONG - Bảo - 10 HS2, 5 LMC, 10 TCS (hết số chia). Sales      ← SKU đủ: xanh · thiếu: đỏ + (hết số chia/kho), xếp cuối
   Duyệt | Sửa | Từ chối | Note                                  ← 1 hàng chữ nhỏ; phía sales: dòng trạng thái */
const skuChk = o => { if (o.st !== 'pend' && o.st !== 'blk') return null; const ck = check(o.who, Object.fromEntries(o.lines.map(l => [l.sku, l.q])), o.id); const m = {}; ck.lines.forEach(l => m[l.sku] = l); return m; };
const lackTxt = w => w.includes('chia') && w.includes('kho') ? 'hết số chia/kho' : w.includes('kho') ? 'hết kho' : 'hết số chia';
const stTxt = o => ({ pend: 'Chờ NPP duyệt', ok: o.keyed ? '✓ Xong' : o.kreq ? 'Đã duyệt · chờ sales key' : 'Đã duyệt', blk: o.re ? 'Đã gửi lại · ' + o.re : 'Vượt số chia/kho · chờ NPP', rej: 'NPP từ chối' + (o.why ? ': ' + o.why : ''), cancel: 'Đã huỷ', del: 'Đã xoá' }[o.st] || '');
export function card(o, opt = {}) {
  if (!o) return '';
  const srView = isSR() && !isNPP();
  let a = opt.noAct ? '' : actions(o);
  if (srView && o.st === 'pend') a = '';
  const n = opt.thread ? S.ST.msgs.filter(m => m.th === 'o:' + o.id).length : 0;
  const ck = skuChk(o); const nm = outOf(o) || '—'; const code = o.out && o.out !== nm ? o.out : '';
  const L = o.lines.map(l => ({ l, c: ck && ck[l.sku] })).sort((x, y) => (x.c && x.c.why.length ? 1 : 0) - (y.c && y.c.why.length ? 1 : 0));
  const sk = L.map(({ l, c }) => { const bad = c && c.why.length; return `<span class="${c ? (bad ? 'o2no' : 'o2ok') : ''}">${fmt(l.q)} ${esc(l.sku)}${bad ? ' (' + lackTxt(c.why) + ')' : ''}</span>`; }).join(', ');
  return `<article class="oc2 o3 st-${o.st}${opt.ai ? ' inai' : ''}" data-id="${o.id}">
   <div class="o3c" data-a="open" data-id="${o.id}">${code ? esc(code) + ' · ' : ''}${when(o.at)}</div>
   <div class="o3l" data-a="open" data-id="${o.id}"><b>${esc(nm)}</b> - ${esc(pn(o.who).split(' ').slice(-1)[0])} - ${sk}. ${o.ch === 'tele' ? 'Telesales' : 'Sales'}</div>
   ${noteLine(o)}
   <div class="o3a">${a}<span class="o3s${o.st === 'ok' && o.keyed ? ' okd' : ''}">${esc(stTxt(o))}</span>${opt.thread && n ? `<button class="lnk th" data-a="open" data-id="${o.id}" title="Trao đổi">💬 ${n}</button>` : ''}</div></article>`;
}

/* ---------- chi tiết đơn ---------- */
export function openOrder(id, mode) {
  const o = ord(id); if (!o) { toast('Đơn của người khác'); return; }
  S.UI.open = { k: 'o', id, mode };
  const P = S.ST.people.find(p => p.k === o.who) || { n: o.who };
  const R = S.ST.msgs.filter(m => m.th === 'o:' + id);
  const edit = mode === 'edit', ret = mode === 'ret', rej = mode === 'rej', nte = mode === 'note', se = mode === 'sredit' && (o.st === 'blk' || o.st === 'rej' || o.st === 'pend') && !o.re;
  const head = `${esc(P.n)} · ${esc(outOf(o) || '—')}<small>${o.id} · ${dshort(o.at)} ${o.at.slice(11, 16)}${phOf(o) ? ' · ' + tel(phOf(o)) : ''}</small>`;
  const lines = `<table class="tb"><thead><tr><th>SKU</th><th class="n">SL</th>${o.st === 'ok' ? '<th class="n">Đã trả</th><th class="n">Key</th>' : '<th class="n">Chia còn lúc gửi</th><th class="n">Kho còn lúc gửi</th>'}${edit ? '<th class="n fill">✎ Duyệt bao nhiêu</th>' : ''}${ret ? '<th class="n fill">✎ Trả / thiếu</th>' : ''}</tr></thead><tbody>
   ${o.lines.map(l => `<tr><td><b>${esc(l.sku)}</b>${l.why && l.why.length && o.st !== 'ok' ? ` <span class="tag red">${l.why.map(w => w === 'chia' ? 'vượt chia' : 'kho thiếu').join(' + ')}</span>` : ''}</td><td class="n">${l.q0 && l.q0 !== l.q ? `<s class="mu">${fmt(l.q0)}</s> ` : ''}${fmt(l.q)}</td>
   ${o.st === 'ok' ? `<td class="n">${fmt(l.r || 0)}</td><td class="n">${keyCell(o, l)}</td>` : `<td class="n">${isFree(l.sku) ? 'tự do' : fmt(l.cc)}</td><td class="n">${l.kc == null ? '<span class="mu">chưa có sổ</span>' : fmt(l.kc)}</td>`}
   ${edit ? `<td class="n"><input class="num" type="number" min="0" max="${l.q}" data-ed="${esc(l.sku)}" value="${l.q}"></td>` : ''}${ret ? `<td class="n"><input class="num" type="number" min="0" max="${l.q - (l.r || 0)}" data-ret="${esc(l.sku)}" placeholder="0"></td>` : ''}</tr>`).join('')}</tbody></table>`;
  let form = '', foot = actions(o, true);
  if (se) { const have = new Set(o.lines.map(l => l.sku)); const A = T.agg(S.ST);
    const own = k => o.st === 'pend' ? o.lines.filter(l => l.sku === k).reduce((a, l) => a + l.q, 0) : 0;   /* số đơn này đang giữ: cộng lại cho đúng mức sửa được */
    const row = (k, q) => `<tr><td><b>${esc(k)}</b></td><td class="n">${isFree(k) ? 'tự do' : fmt(A.con(o.who, k) + own(k))}</td><td class="n">${!A.kho[k] || A.kho[k].set === false ? '<span class="mu">chưa nhập</span>' : fmt(A.kho[k].con + own(k))}</td><td class="n"><input class="num" type="number" min="0" data-se="${esc(k)}" value="${q}"></td></tr>`;
    form = `<p class="mu sm">Chia còn / kho còn là số hiện tại (đã cộng lại phần đơn này đang giữ).</p><table class="tb" id="seT"><thead><tr><th>SKU</th><th class="n">Chia còn</th><th class="n">Kho còn</th><th class="n fill">✎ Sửa thành</th></tr></thead><tbody>${o.lines.map(l => row(l.sku, l.q0 || l.q)).join('')}</tbody></table>
      <label class="lb">Thêm SKU<select id="seAdd"><option value="">— chọn —</option>${S.ST.skus.filter(s => !have.has(s.k)).map(s => `<option value="${esc(s.k)}">${esc(s.k)} · ${esc(s.n)}</option>`).join('')}</select></label>`;
    foot = `<button class="btn" data-a="open" data-id="${id}">Thôi</button><button class="btn p" data-a="doSrEdit" data-id="${id}">Gửi lại đơn đã sửa</button>`; }
  if (edit) { form = `<label class="lb">Lý do sửa (gửi vào nhóm)<input id="edWhy" maxlength="300" placeholder="VD: kho L35 giữ cho đơn tiệc"></label><p class="mu sm">Chỉ giảm được. Phần giảm trả lại số chia của SR.</p>`; foot = `<button class="btn" data-a="open" data-id="${id}">Thôi</button><button class="btn p" data-a="doEdit" data-id="${id}" data-v="${o.v || 0}">Duyệt với số này</button>`; }
  if (rej) { form = `<div class="lb">Lý do từ chối (gửi cho SR)</div><div class="chips">${['Hết hàng', 'Outlet còn nợ', 'Ngoài tuyến giao hôm nay', 'Sai giá, sai SKU'].map(x => `<button class="chip" data-a="rw" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div><input id="rjW" maxlength="300" placeholder="Hoặc ghi lý do khác">`;
    foot = `<button class="btn" data-a="open" data-id="${id}">Thôi</button><button class="btn red" data-a="doRej" data-id="${id}">Từ chối đơn</button>`; }
  if (ret) { form = `<label class="lb">Loại<select id="retWhy"><option>Giao thiếu, chưa giao đủ</option><option>Outlet trả lại</option><option>Sai SKU</option><option>Khác</option></select></label><p class="mu sm">Ghi khi NPP đã nhận lại hàng hoặc giao thiếu. Số này cộng lại số chia của SR và tồn kho.</p>`;
    foot = `<button class="btn" data-a="open" data-id="${id}">Thôi</button><button class="btn p" data-a="doRet" data-id="${id}">Ghi lại</button>`; }
  if (nte) { form = `<label class="lb">Note cho đơn này (lưu lại, sales và SS cùng thấy)<textarea id="ntIn" rows="3" maxlength="500" placeholder="VD: giao chiều mai · outlet hẹn trả tiền thứ 6 · thiếu vỏ két"></textarea></label><div class="chips">${['Giao trong ngày', 'Giao ngày mai', 'Outlet hẹn lại', 'Thiếu vỏ két', 'Đã thu tiền'].map(x => `<button class="chip" data-a="nq" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div>`;
    foot = `<button class="btn" data-a="open" data-id="${id}">Thôi</button><button class="btn p" data-a="doNote" data-id="${id}">Lưu note</button>`; }
  if (isNPP() && o.st === 'pend' && !mode) foot += `<button class="btn ghost" data-a="cancelOrd" data-id="${id}">Huỷ đơn</button>`;
  if (!mode) foot += `<button class="btn" data-a="issOrd" data-id="${id}">Tạo vấn đề</button>`;
  const notes = (o.notes || []).length ? `<h3>Note</h3><div class="thr">${o.notes.map(n => `<div class="tm"><b>📝 ${esc(idName(n.by))}</b> <span class="mu sm">${when(n.at)}</span><p>${esc(n.txt)}</p></div>`).join('')}</div>` : '';
  /* 12/12 · màn có ô cần điền: ghi rõ VIỆC CẦN LÀM ở trên cùng, ô điền tô vàng, ẩn bớt thông tin phụ (tiến trình, trao đổi, lịch sử) */
  const TODO = se ? 'Sửa số thùng ở <b>ô vàng</b> (đặt 0 để bỏ SKU, thêm SKU ở ô bên dưới) → bấm <b>Gửi lại đơn đã sửa</b>'
    : edit ? 'Nhập số duyệt ở <b>ô vàng</b> (chỉ giảm được) và ghi lý do → bấm <b>Duyệt với số này</b>'
    : rej ? 'Bấm chọn 1 lý do hoặc ghi lý do ở <b>ô vàng</b> → bấm <b>Từ chối đơn</b>'
    : ret ? 'Nhập số thùng trả / giao thiếu ở <b>ô vàng</b>, chọn loại → bấm <b>Ghi lại</b>'
    : nte ? 'Ghi note ở <b>ô vàng</b> (hoặc bấm chọn nhanh) → bấm <b>Lưu note</b>' : '';
  const body = TODO ? `<div class="todo-box">👉 ${TODO}</div>${se ? '' : lines}${form}` : `${phases(o)}${lines}${finLine(o)}${form}${notes}
   <h3>Trao đổi về đơn</h3><div class="thr">${R.map(m => `<div class="tm ${m.by === 'sys' ? 'sys' : ''}"><b>${esc(idName(m.by))}</b> <span class="mu sm">${when(m.at)}</span><p>${esc(m.txt)}</p></div>`).join('') || '<p class="mu">Chưa có trao đổi</p>'}</div>
   <div class="reply"><textarea id="thIn" rows="1" maxlength="2000" placeholder="Nhắn về đơn này…">${esc(S.UI.drafts['o:' + id] || '')}</textarea><button class="btn p" data-a="sendTh" data-th="o:${id}">Gửi</button></div>
   <h3>Lịch sử</h3><div class="log">${o.log.map(([t, x]) => `<div><span class="mu">${dshort(t)} ${esc(t.slice(11, 16))}</span> · ${esc(x)}</div>`).join('')}</div>`;
  sheet(head, body, foot);
  const th = $('#sh .thr'); if (th) th.scrollTop = th.scrollHeight;
}
export function refreshOpen() { const o = S.UI.open; if (!o || !$('#sh').classList.contains('on')) return; if (o.k === 'o' && !$('#sh input:focus,#sh textarea:focus')) openOrder(o.id, o.mode); }

/* ---------- thao tác ---------- */
const lines = sel => { const r = {}; $$(sel).forEach(i => { const v = Math.floor(+i.value); if (v > 0) r[i.dataset.ret || i.dataset.ed] = v; }); return r; };
on('open', el => openOrder(el.dataset.id, el.dataset.m));
document.addEventListener('change', e => { if (e.target.id !== 'seAdd' || !e.target.value) return; const k = e.target.value, A = T.agg(S.ST), o = ord(S.UI.open && S.UI.open.id); if (!o) return;
  const tr = document.createElement('tr'); tr.innerHTML = `<td><b>${esc(k)}</b></td><td class="n">${isFree(k) ? 'tự do' : fmt(A.con(o.who, k))}</td><td class="n">${fmt(A.kho[k] ? A.kho[k].con : 0)}</td><td class="n"><input class="num" type="number" min="0" data-se="${esc(k)}" value=""></td>`;
  $('#seT tbody').appendChild(tr); const op = e.target.querySelector(`option[value="${k}"]`); if (op) op.disabled = true; e.target.value = ''; tr.querySelector('input').focus(); });
on('doSrEdit', async el => { const L = {}; $$('[data-se]').forEach(i => { const v = Math.floor(+i.value || 0); if (v > 0) L[i.dataset.se] = v; }); if (!Object.keys(L).length) { toast('Nhập ít nhất 1 SKU'); return; }
  const r = await act('srEdit', { id: el.dataset.id, lines: L }, x => x.st === 'pend' ? 'Đã gửi lại · chờ NPP duyệt' : 'Vẫn vượt số chia/kho · đơn còn chặn'); if (r) openOrder(el.dataset.id); });
/* 09/12 · duyệt: tính trước trên máy; làm âm chia/kho thì hỏi 1 lần (kể cả đơn vàng), gửi kèm phiên bản đơn đang xem */
const overMsg = (o, q) => { const ck = check(o.who, q || Object.fromEntries(o.lines.map(l => [l.sku, l.q])), o.id); const b = ck.lines.filter(l => l.why.length);
  return b.map(l => l.sku + ': ' + l.why.map(w => w === 'kho' ? 'kho còn ' + fmt(l.kc - l.q) : 'chia còn ' + fmt(l.cc - l.q)).join(', ')).join('\n'); };
on('approve', async el => { const o0 = ord(el.dataset.id); if (!o0) return; const ov = overMsg(o0); if (ov && !confirm('Duyệt đơn ' + o0.id + ' sẽ làm âm:\n' + ov + '\n\nVẫn duyệt?')) return; const r = await act('approve', { id: el.dataset.id, v: o0.v || 0, force: ov ? 1 : 0 }, 'Đã duyệt ' + el.dataset.id); if (r && S.UI.open) openOrder(el.dataset.id); });
on('delOrd', async el => { if (!confirm('Xoá đơn ' + el.dataset.id + '? Đơn rác sẽ biến khỏi danh sách.')) return; const r = await act('del', { id: el.dataset.id }, 'Đã xoá đơn'); if (r) closeSheet(); });
on('kreq', async el => { const r = await act('kreq', { id: el.dataset.id }, 'Đã báo key · sales thấy nút Key ngay'); if (r && S.UI.open) openOrder(el.dataset.id); });
on('key', async el => { const v = +el.dataset.v, sku = el.dataset.sku; const r = await act('key', { id: el.dataset.id, sku, v }, v ? (sku === '*' ? 'Đã key cả đơn · NPP thấy ngay' : 'Đã key ' + sku) : 'Đã bỏ key ' + sku); if (r && S.UI.open) openOrder(el.dataset.id); });
on('doEdit', async el => { const nq = {}; let bad = false; $$('[data-ed]').forEach(i => { if (i.value.trim() === '') bad = true; nq[i.dataset.ed] = Math.floor(+i.value); });
  if (bad) { toast('Ô nào cũng cần số (0 là bỏ SKU đó)'); return; }
  if (Object.values(nq).every(v => !v) && !confirm('Tất cả bằng 0 là từ chối đơn. Tiếp tục?')) return;
  const o0 = ord(el.dataset.id); const ov = o0 && Object.values(nq).some(v => v) ? overMsg(o0, Object.fromEntries(Object.entries(nq).filter(([, v]) => v > 0))) : '';
  if (ov && !confirm('Duyệt với số này sẽ làm âm:\n' + ov + '\n\nVẫn duyệt?')) return;
  const r = await act('approve', { id: el.dataset.id, newQ: nq, why: $('#edWhy').value.trim(), v: +el.dataset.v || 0, force: ov ? 1 : 0 }); if (r) { toast('Đã xử lý ' + el.dataset.id, 'ok'); openOrder(el.dataset.id); } });
on('rw', el => { $('#rjW').value = el.dataset.v; $$('[data-a=rw]').forEach(b => b.classList.toggle('on', b === el)); });
on('doRej', async el => { const w = $('#rjW').value.trim(); if (!w) { toast('Chọn hoặc ghi lý do'); return; } const r = await act('reject', { id: el.dataset.id, why: w, v: (ord(el.dataset.id) || {}).v || 0 }, 'Đã từ chối, số đang giữ được trả lại'); if (r) closeSheet(); });
on('cancelOrd', async el => { if (!confirm('Huỷ đơn ' + el.dataset.id + '?')) return; const r = await act('cancel', { id: el.dataset.id }, 'Đã huỷ đơn'); if (r) closeSheet(); });
on('doRet', async el => { const l = lines('[data-ret]'); if (!Object.keys(l).length) { toast('Nhập số thùng'); return; } const r = await act('ret', { id: el.dataset.id, ret: l, why: $('#retWhy').value }, 'Đã ghi · cộng lại số chia và tồn kho'); if (r) openOrder(el.dataset.id); });
on('nq', el => { const t = $('#ntIn'); if (t) { t.value = (t.value.trim() ? t.value.trim() + ' · ' : '') + el.dataset.v; t.focus(); } });
on('doNote', async el => { const t = $('#ntIn'); const x = t ? t.value.trim() : ''; if (!x) { toast('Ghi nội dung note'); return; } const r = await act('note', { id: el.dataset.id, txt: x }, 'Đã lưu note · mọi người thấy ngay'); if (r) openOrder(el.dataset.id); });
on('resend', async el => { const o = ord(el.dataset.id); if (!o) return; const ck = check(o.who, Object.fromEntries(o.lines.map(l => [l.sku, l.q0 || l.q])), o.id);
  const q = {}; for (const l of ck.lines) { const m = Math.min(l.q, l.max); if (m > 0) q[l.sku] = m; }
  if (!Object.keys(q).length) { toast('Không còn số chia hoặc tồn kho cho các SKU này'); return; }
  const r = await act('place', { who: o.who, out: o.out || '', on: o.on || '', ph: o.ph || '', lines: q, note: 'Gửi lại mức còn lại của ' + o.id, via: o.via || '', from: o.id }, x => 'Đã gửi lại thành đơn ' + x.id); if (r) closeSheet(); });
on('sendTh', async el => { const i = $('#thIn'); const x = i.value.trim(); if (!x) return; const th = el.dataset.th; S.UI.drafts[th] = ''; i.value = '';
  const r = await act('reply', { th, txt: x }); if (!r) { S.UI.drafts[th] = x; } if (S.UI.open) openOrder(S.UI.open.id, S.UI.open.mode); });
export { tel };
export const convOfOrder = o => convOf(o.who);
export const _r = rerender;

/* 12/12 · thẻ đơn 3 dòng: dòng nào tràn thì thu nhỏ chữ dần (tối thiểu 9px) cho vừa 1 dòng */
const fitO3 = () => { document.querySelectorAll('.oc2.o3 .o3l,.oc2.o3 .o3a').forEach(e => {
  if (e.style.fontSize) e.style.fontSize = ''; e.classList.remove('wrap'); if (e.scrollWidth <= e.clientWidth + 1) return;
  let f = parseFloat(getComputedStyle(e).fontSize); const r = e.clientWidth / e.scrollWidth; f = Math.max(9, Math.floor(f * r * 2) / 2); e.style.fontSize = f + 'px';
  while (e.scrollWidth > e.clientWidth + 1 && f > 9) { f -= 0.5; e.style.fontSize = f + 'px'; }
  if (e.scrollWidth > e.clientWidth + 1) e.classList.add('wrap'); }); };   /* nhỏ tới 9px vẫn không vừa → cho xuống dòng, không cắt mất hàng */
{ let fq = 0; const q = () => { if (!fq) fq = requestAnimationFrame(() => { fq = 0; fitO3(); }); };
  new MutationObserver(q).observe(document.body, { childList: true, subtree: true }); addEventListener('resize', q); }
