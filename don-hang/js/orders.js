/* Đơn hàng theo vai trò: NPP = bảng 4 cột · SS/QL = tổng quan + bảng tra cứu · SR = đơn của tôi + số chia còn. */
import { S, T, esc, fmt, when, today, dshort, $, isSR, isNPP, pn, outOf, phOf, qty, keyN, mineOrders, stage, STAGE, stTag, agg, isFree, on, csv, rerender, check, act, sheet } from './core.js?v=202612090347';
import { card, finLine } from './card.js?v=202612090347';

const F = () => S.UI.f;                     // bộ lọc: d (today|all), q (tìm), st
const inDay = o => F().d !== 'today' || o.at.startsWith(today()) || o.st === 'pend' || stage(o) === 'tokey';
const hit = o => { const q = (F().q || '').toLowerCase(); return !q || [o.id, pn(o.who), outOf(o), o.out || '', phOf(o), ...o.lines.map(l => l.sku)].join(' ').toLowerCase().includes(q); };
const bar = (extra = '') => `<div class="tools"><div class="seg">${[['today', 'Hôm nay'], ['all', 'Cả tuần']].map(([k, n]) => `<button class="${(F().d || 'today') === k ? 'on' : ''}" data-a="fd" data-v="${k}">${n}</button>`).join('')}</div>
  <input type="search" id="fq" placeholder="Tìm outlet, SR, mã đơn, SKU" value="${esc(F().q || '')}">${extra}</div>`;
on('fd', el => { F().d = el.dataset.v; rerender(); });
on('fst', el => { F().st = F().st === el.dataset.v ? '' : el.dataset.v; rerender(); });
document.addEventListener('input', e => { if (e.target.id === 'fq') { F().q = e.target.value; const p = e.target.selectionStart; rerender(); const i = $('#fq'); if (i) { i.focus(); i.setSelectionRange(p, p); } } });

/* ---------- NPP: bảng đơn ---------- */
const COLS = [['pend', 'Chờ duyệt', 'amber'], ['tokey', 'Chờ key', 'blue'], ['keyed', 'Đã key', 'green'], ['bad', 'Bị chặn · từ chối', 'red']];
function mini(o) {
  const st = stage(o); const f = T.fin(o); const extra = Object.keys(f.ret).length || Object.keys(f.short).length;
  const btn = st === 'pend' ? `<button class="btn p s" data-a="approve" data-id="${o.id}">Duyệt</button>` : st === 'tokey' ? `<button class="btn p s" data-a="key" data-id="${o.id}" data-sku="*" data-v="1">Key cả đơn</button>` : '';
  return `<article class="mc" data-a="open" data-id="${o.id}"><div class="mh"><b>${esc(outOf(o) || '—')}</b><span class="mu sm">${when(o.at)}</span></div>
   <div class="mu sm">${esc(pn(o.who))} · ${o.id}${phOf(o) ? ' · ☎ ' + esc(phOf(o)) : ''}</div>
   <div class="ml">${o.lines.map(l => `<span>${esc(l.sku)} <b>${fmt(l.q)}</b>${l.k ? ' ✓' : ''}</span>`).join('')}</div>
   ${st === 'tokey' && keyN(o) ? `<div class="sm amber-t">Đã key ${keyN(o)}/${o.lines.length}</div>` : ''}${extra ? `<div class="sm amber-t">${Object.entries(f.ret).map(([k, q]) => 'Trả ' + (k === '?' ? '' : k + ' ') + q).concat(Object.entries(f.short).map(([k, q]) => 'Thiếu ' + k + ' ' + q)).join(' · ')}</div>` : ''}
   ${st === 'bad' ? `<div class="sm red-t">${o.st === 'rej' ? 'Từ chối: ' + esc(o.why || '') : 'Vượt số chia hoặc kho thiếu'}</div>` : ''}${btn ? `<div class="mb">${btn}</div>` : ''}</article>`;
}
export function viewBoard(main) {
  const L = mineOrders().filter(o => o.st !== 'cancel' && inDay(o) && hit(o));
  main.innerHTML = bar(`<span class="mu sm">Bấm vào đơn để xem, sửa số, từ chối, ghi trả</span>`) + `<div class="board">${COLS.map(([k, n, c]) => { const C = L.filter(o => stage(o) === k).sort((a, b) => k === 'pend' || k === 'tokey' ? a.at.localeCompare(b.at) : b.at.localeCompare(a.at));
    return `<section class="col"><h3><i class="dot ${c}"></i>${n}<span class="cnt">${C.length}</span></h3><div class="cards">${C.map(mini).join('') || '<p class="mu pad">Trống</p>'}</div></section>`; }).join('')}</div>`;
}

/* ---------- SS / QL: tổng quan ---------- */
export function viewOverview(main) {
  const M = mineOrders(); const td = M.filter(o => o.at.startsWith(today()));
  const n = k => M.filter(o => stage(o) === k).length;
  const tile = (k, lab, v, c) => `<button class="kpi ${c} ${F().st === k ? 'on' : ''}" data-a="fst" data-v="${k}"><small>${lab}</small><b>${v}</b></button>`;
  const L = M.filter(o => inDay(o) && hit(o) && (!F().st || (F().st === 'ret' ? (o.st === 'ok' && (Object.keys(T.fin(o).ret).length || Object.keys(T.fin(o).short).length)) : stage(o) === F().st))).sort((a, b) => b.at.localeCompare(a.at));
  main.innerHTML = `<div class="kpis">${tile('pend', 'Chờ NPP duyệt', n('pend'), 'amber')}${tile('tokey', 'Đã duyệt, chờ key', n('tokey'), 'blue')}${tile('keyed', 'Đã key', n('keyed'), 'green')}${tile('bad', 'Bị chặn · từ chối', n('bad'), 'red')}${tile('ret', 'Có trả · giao thiếu', M.filter(o => o.st === 'ok' && (Object.keys(T.fin(o).ret).length || Object.keys(T.fin(o).short).length)).length, 'amber')}
    <div class="kpi"><small>Thùng đã duyệt hôm nay</small><b>${fmt(td.filter(o => o.st === 'ok').reduce((a, o) => a + qty(o), 0))}</b></div></div>
   ${bar(`<button class="btn s" data-a="csvOrders">Tải Excel</button>`)}${F().st ? `<p class="mu sm">Đang lọc: <b>${F().st === 'ret' ? 'Có trả · giao thiếu' : STAGE[F().st]}</b> · <button class="lnk" data-a="fst" data-v="${F().st}">bỏ lọc</button></p>` : ''}
   <div class="tbw"><table class="tb list"><thead><tr><th>Lúc</th><th>SR</th><th>Outlet</th><th>SĐT</th><th>SKU</th><th class="n">Thùng</th><th>Trạng thái</th><th>Key</th><th>Ghi chú</th></tr></thead><tbody>
   ${L.slice(0, 400).map(o => { const f = T.fin(o); const ex = [...Object.entries(f.ret).map(([k, q]) => 'Trả ' + (k === '?' ? '' : k + ' ') + q), ...Object.entries(f.short).map(([k, q]) => 'Thiếu ' + k + ' ' + q)].join(', ');
     return `<tr data-a="open" data-id="${o.id}"><td class="nw">${when(o.at)}<div class="mu sm">${o.id}</div></td><td>${esc(pn(o.who))}</td><td>${esc(outOf(o) || '—')}</td><td class="nw">${esc(phOf(o))}</td><td>${o.lines.map(l => esc(l.sku) + ' ' + fmt(l.q)).join(', ')}</td><td class="n">${fmt(qty(o))}</td><td>${stTag(o)}</td><td>${o.st !== 'ok' ? '' : o.keyed ? '<span class="green-t">✓</span>' : `<span class="amber-t">${keyN(o)}/${o.lines.length}</span>`}</td><td class="sm">${o.st === 'rej' ? esc(o.why || '') : esc(ex)}</td></tr>`; }).join('') || `<tr><td colspan="9" class="empty">Không có đơn${F().d === 'today' ? ' hôm nay · bấm Cả tuần để xem thêm' : ''}</td></tr>`}</tbody></table></div>`;
}
on('csvOrders', () => { const st = { ok: 'Đã duyệt', pend: 'Chờ duyệt', blk: 'Bị chặn', rej: 'Từ chối', cancel: 'Đã huỷ' };
  csv('don-hang-TG3-' + today() + '.csv', [['Mã đơn', 'Ngày giờ', 'SR', 'Nhóm', 'Mã outlet', 'Outlet', 'SĐT', 'SKU', 'Thùng', 'Key lúc', 'Trả', 'Giao thiếu', 'Trạng thái', 'Tình trạng', 'Lý do / ghi chú'],
    ...mineOrders().flatMap(o => { const f = T.fin(o); const P = S.ST.people.find(p => p.k === o.who) || {}; return o.lines.map(l => [o.id, o.at, pn(o.who), P.g || '', o.out || '', outOf(o), phOf(o), l.sku, l.q, l.k || '', (l.r || 0) - (f.short[l.sku] || 0), f.short[l.sku] || 0, st[o.st], f.t, o.why || '']); })]); });

/* ---------- SR: đơn của tôi ---------- */
/* 09/12 · SR: một bảng theo SKU (Số chia → Đã duyệt → Đang chờ → Còn được lên · Kho NPP) + nút Lên đơn dạng form, rồi danh sách đơn. */
const AAK = ['HS25', 'HSC', 'HSB', 'LMC', 'TS25', 'TSS', 'TS'];
export function viewMine(main) {
  const A = agg(), w = S.ME.who;
  const M = mineOrders().filter(o => hit(o) && (!F().st || stage(o) === F().st)).sort((a, b) => b.at.localeCompare(a.at));
  const all = mineOrders(); const cnt = k => all.filter(o => stage(o) === k).length;
  const SK = S.ST.skus.filter(s => !isFree(s.k) || (A.xuat[w][s.k] || A.giu[w][s.k]));
  const DM = {}; for (const a of S.ST.adj) if (a.src === 'dms' && a.from === w) DM[a.sku] = (DM[a.sku] || 0) + a.q;   /* đã bán theo DMS trước khi dùng app */
  const row = (lab, ks, cls) => { const sm = f => ks.reduce((t, k) => t + (isFree(k) ? 0 : f(k)), 0);
    const ch = sm(k => A.chia[w][k] + (DM[k] || 0)), dm = sm(k => DM[k] || 0), da = sm(k => A.xuat[w][k] - A.tra[w][k]), gi = sm(k => A.giu[w][k]), co = sm(k => A.con(w, k));
    const one = ks.length === 1 ? ks[0] : null, fr = one && isFree(one);
    const kho = one ? A.kho[one].con : null;
    return `<tr class="${cls || ''}" ${one ? `data-a="cell" data-w="${esc(w)}" data-s="${esc(one)}"` : ''}><td class="nw"><b>${esc(lab)}</b></td>
      <td class="n">${fr ? '<span class="mu">tự do</span>' : fmt(ch)}</td><td class="n mu">${dm ? fmt(dm) : '·'}</td><td class="n">${fmt(fr ? A.xuat[w][one] - A.tra[w][one] : da)}</td><td class="n">${gi || (fr && A.giu[w][one]) ? fmt(fr ? A.giu[w][one] : gi) : '<span class="mu">·</span>'}</td>
      <td class="n big2 ${fr ? 'mu' : co < 0 ? 'red-t' : ch > 0 && co < ch * 0.1 ? 'amber-t' : 'green-t'}">${fr ? 'tự do' : fmt(co)}</td>
      <td class="n ${kho != null && kho <= 0 ? 'red-t' : 'mu'}">${kho == null ? '' : fmt(kho)}</td></tr>`; };
  const aa = SK.filter(s => AAK.includes(s.k)).map(s => s.k), bb = SK.filter(s => !AAK.includes(s.k)).map(s => s.k);
  main.innerHTML = `<div class="mhead"><div><h3 class="sec" style="margin:0">Số chia tuần ${S.ST.week ? dshort(S.ST.week.from) + '–' + dshort(S.ST.week.to) : ''} · NPP TG3</h3>
     <p class="mu sm" style="margin:4px 0 0">Còn được lên = Đầu kỳ − Bán trước app (DMS) − Đã duyệt − Đang chờ duyệt. Từ khi dùng app chỉ tính đơn NPP duyệt. Bấm 1 dòng để xem chi tiết.</p></div>
     <button class="btn p big-btn" data-a="newOrd">＋ Lên đơn</button></div>
   <div class="tbw"><table class="tb sk"><thead><tr><th>SKU</th><th class="n">Đầu kỳ</th><th class="n">Bán trước app<br><span class="mu sm">DMS ${(() => { const d = S.ST.adj.filter(a => a.src === 'dms').map(a => a.at.slice(0, 10)).sort().pop(); return d ? 'đến ' + dshort(d) : ''; })()}</span></th><th class="n">Đã duyệt<br><span class="mu sm">trong app</span></th><th class="n">Đang chờ</th><th class="n">Còn được lên</th><th class="n">Kho NPP</th></tr></thead><tbody>
   ${SK.map(s => row(s.k, [s.k])).join('')}${row('AA', aa, 'tot')}${row('BB', bb, 'tot')}${row('TỔNG', [...aa, ...bb], 'tot')}</tbody></table></div>
   <h3 class="sec">Đơn của tôi</h3>
   <div class="tools"><div class="seg">${[['', 'Tất cả'], ['pend', 'Chờ duyệt'], ['tokey', 'Chờ key'], ['keyed', 'Đã key'], ['bad', 'Bị chặn']].map(([k, n]) => `<button class="${(F().st || '') === k ? 'on' : ''}" data-a="fst" data-v="${k || F().st || ''}">${n}${k ? ' ' + cnt(k) : ''}</button>`).join('')}</div><input type="search" id="fq" placeholder="Tìm outlet, mã đơn" value="${esc(F().q || '')}"></div>
   <div class="grid">${M.slice(0, 120).map(o => card(o, { thread: true })).join('') || '<p class="empty">Chưa có đơn tuần này. Bấm ＋ Lên đơn.</p>'}</div>`;
}

/* ---------- form Lên đơn (SR) ---------- */
const newRid = () => { if (S.UI.no) S.UI.no.rid = Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };   /* đổi nội dung đơn → mã gửi mới; bấm gửi lại y nguyên (sau mất mạng) → giữ mã, không ra 2 đơn */
const NO = () => S.UI.no || (S.UI.no = { out: '', q: '', ph: '', L: {}, rid: Date.now().toString(36) + Math.random().toString(36).slice(2, 7) });
const nd = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();   /* tìm không dấu */
function noOuts() { const q = nd(NO().q.trim()), w = S.ME.who;
  const L = S.OUTS.filter(o => (!o[3] || o[3] === w)).filter(o => !q || q.split(/\s+/).every(t => nd(o[0] + ' ' + o[1] + ' ' + (o[2] || '')).includes(t)));
  return L.sort((a, b) => (b[3] === w) - (a[3] === w) || a[1].localeCompare(b[1])).slice(0, 8); }
function noBody() { const n = NO(), A = agg(), w = S.ME.who; const o = n.out && S.outById[n.out];
  const ck = check(w, n.L); const by = Object.fromEntries(ck.lines.map(l => [l.sku, l]));
  const SK = S.ST.skus;
  return `<label class="lb">Outlet</label>${o ? `<div class="pick"><b>${esc(o[1])}</b> <span class="mu">${esc(o[0])} · ${esc(o[2] || '')}</span><button class="lnk" data-a="noOutX">Đổi</button></div>`
      : `<input id="noQ" placeholder="Gõ tên hoặc mã outlet" value="${esc(n.q)}" autocomplete="off"><div class="olist">${noOuts().map(x => `<button data-a="noOut" data-v="${esc(x[0])}"><b>${esc(x[1])}</b><span class="mu sm">${esc(x[0])} · ${esc(x[2] || '')}${x[3] === w ? ' · tuyến bạn' : ''}</span></button>`).join('') || '<p class="mu sm">Không thấy outlet</p>'}</div>`}
    <label class="lb">SĐT outlet (không bắt buộc)<input id="noPh" inputmode="tel" value="${esc(n.ph || (n.out && (S.ST.phones || {})[n.out]) || '')}"></label>
    <table class="tb noq"><thead><tr><th>SKU</th><th class="n">Còn được lên</th><th class="n">Kho NPP</th><th class="n">Số thùng</th></tr></thead><tbody>
    ${SK.map(s => { const fr = isFree(s.k), c = A.con(w, s.k), l = by[s.k], bad = l && l.why.length;
      return `<tr class="${bad ? 'badr' : ''}"><td><b>${esc(s.k)}</b><div class="mu sm">${esc(s.n || '')}</div></td><td class="n ${!fr && c <= 0 ? 'red-t' : ''}">${fr ? 'tự do' : fmt(c)}</td><td class="n mu">${fmt(A.kho[s.k].con)}</td>
        <td class="n"><input class="qin" data-no="${esc(s.k)}" type="number" inputmode="numeric" min="0" value="${n.L[s.k] || ''}">${bad ? `<div class="red-t sm">${l.why.includes('chia') ? 'vượt số chia' : ''}${l.why.length > 1 ? ' · ' : ''}${l.why.includes('kho') ? 'kho không đủ' : ''}</div>` : ''}</td></tr>`; }).join('')}
    </tbody></table>`; }
function noFoot() { const n = NO(); const ck = check(S.ME.who, n.L); const tot = ck.lines.reduce((t, l) => t + l.q, 0);
  const msg = !tot ? 'Nhập số thùng' : !n.out ? 'Chọn outlet' : ck.ok ? `${fmt(tot)} thùng · đủ số chia và kho` : 'Có SKU vượt số chia hoặc kho: gửi vẫn được nhưng đơn sẽ bị chặn';
  return `<span class="sm ${ck.ok ? 'green-t' : tot ? 'red-t' : 'mu'}" id="noMsg">${msg}</span><button class="btn p" data-a="noSend" ${!tot || !n.out ? 'disabled' : ''}>Gửi đơn cho NPP</button>`; }
function noPaint(keep) { const sb = document.querySelector('#sh .sb'), ft = document.querySelector('#sh footer'); if (!sb) return;
  const a = document.activeElement, id = a && (a.id || (a.dataset && a.dataset.no)), pos = a && a.selectionStart;
  if (!keep) sb.innerHTML = noBody(); else { const b = document.createElement('div'); b.innerHTML = noBody(); b.querySelectorAll('tr').forEach((tr, i) => { const t2 = sb.querySelectorAll('tr')[i]; if (t2 && !t2.contains(a)) t2.replaceWith(tr); }); const ol = sb.querySelector('.olist'), ol2 = b.querySelector('.olist'); if (ol && ol2) ol.replaceWith(ol2); }
  if (ft) ft.innerHTML = noFoot();
  if (!keep && id) { const e = document.getElementById(id) || sb.querySelector(`[data-no="${id}"]`); if (e) { e.focus(); try { e.setSelectionRange(pos, pos); } catch (_) {} } } }
on('newOrd', async () => { S.UI.no = null; if (!S.OUTS.length) { try { S.OUTS = await S.NET.outlets(); S.outById = Object.fromEntries(S.OUTS.map(x => [x[0], x])); } catch (_) {} } sheet('Lên đơn mới<small>NPP TG3 duyệt rồi mới trừ kho</small>', noBody(), noFoot()); setTimeout(() => document.getElementById('noQ')?.focus(), 60); });
on('noOut', el => { NO().out = el.dataset.v; NO().ph = ''; newRid(); noPaint(); });
on('noOutX', () => { NO().out = ''; NO().ph = ''; noPaint(); setTimeout(() => document.getElementById('noQ')?.focus(), 30); });
document.addEventListener('input', e => { if (!S.UI.no || !document.querySelector('#sh.on')) return; const t = e.target;
  if (t.id === 'noQ') { NO().q = t.value; noPaint(true); }
  else if (t.id === 'noPh') { NO().ph = t.value; newRid(); }
  else if (t.dataset && t.dataset.no) { const v = Math.floor(+t.value || 0); if (v > 0) NO().L[t.dataset.no] = v; else delete NO().L[t.dataset.no]; newRid(); noPaint(true); } });
on('noSend', async () => { const n = NO(); if (!n.out) return; const ck = check(S.ME.who, n.L);
  if (!ck.ok && !confirm('Có SKU vượt số chia hoặc kho. Đơn sẽ bị chặn và báo trong nhóm. Vẫn gửi?')) return;
  const r = await act('place', { out: n.out, ph: n.ph || '', lines: n.L, rid: n.rid }, x => x && x.st === 'pend' ? 'Đã gửi đơn ' + x.id + ' · chờ NPP duyệt' : 'Đơn ' + (x && x.id) + ' bị chặn');
  if (r) { S.UI.no = null; document.querySelector('[data-a=closeSheet]')?.click(); } });
export { finLine };
