/* Đơn hàng theo vai trò: NPP = bảng 4 cột · SS/QL = tổng quan + bảng tra cứu · SR = đơn của tôi + số chia còn. */
import { S, T, esc, fmt, when, today, dshort, $, $$, isSR, isNPP, pn, outOf, phOf, qty, keyN, mineOrders as mine0, stage, STAGE, stTag, agg, isFree, on, A, csv, rerender, check, act, sheet, phases, lastNote } from './core.js?v=202612120626';
import { card, finLine, actions, noteLine } from './card.js?v=202612120626';

/* 12/12 · xem theo kênh: Tất cả · Sales · Telesales (giữ khi đổi tab) — mọi bảng/ô đếm trong tab Đơn hàng dùng cùng bộ lọc */
const chOK = o => !S.UI.chv || (S.UI.chv === 'tele' ? o.ch === 'tele' : o.ch !== 'tele');
const mineOrders = () => mine0().filter(chOK);
const chBar = () => { const A = mine0(); const c = k => A.filter(o => o.st !== 'cancel' && o.st !== 'del' && (k === 'tele' ? o.ch === 'tele' : o.ch !== 'tele')).length;
  return `<div class="chv seg">${[['', 'Tất cả'], ['sale', 'Theo sales', c('sale')], ['tele', 'Theo telesales', c('tele')]].map(([k, n, x]) => `<button class="${(S.UI.chv || '') === k ? 'on' : ''}" data-a="chv" data-v="${k}">${n}${x != null ? ' <span class="mu">' + x + '</span>' : ''}</button>`).join('')}</div>`; };
on('chv', el => { S.UI.chv = el.dataset.v; rerender(); });
const F = () => S.UI.f;                     // bộ lọc: d (today|all), q (tìm), st
/* 09/12 · lọc thời gian: Hôm nay (kèm đơn còn chờ xử lý) · Hôm qua · Cả tuần · chọn 1 ngày */
const yday = () => new Date(Date.now() + 7 * 36e5 - 864e5).toISOString().slice(0, 10);
const dSel = () => F().d || 'today';
/* 09/12 · lọc tổng: thời gian · SS · SR/DSM · Outlet · tìm. Theo cột: mỗi cột có lọc thời gian riêng, chỉnh lọc tổng là đặt lại cả 4 cột */
const inDay = (o, d = dSel()) => { if (d === 'all') return true; if (d === 'today') return o.at.startsWith(today()) || o.st === 'pend' || stage(o) === 'tokey'; if (d === 'yday') return o.at.startsWith(yday()); return o.at.startsWith(d.slice(2)); };
const SSG = { tt: ['Thịnh', 'Team Thịnh'], td: ['Điệp', 'Team Điệp'], sd: ['SubD', 'SubD'] };
const grpOf = w => (S.ST.people.find(p => p.k === w) || {}).g || '';
const hit = o => { const f = F(), q = (f.q || '').toLowerCase();
  if (f.ss && grpOf(o.who) !== SSG[f.ss][1]) return false; if (f.sr && o.who !== f.sr) return false;
  if (f.out) { const t = f.out.toLowerCase(); if (!(outOf(o) || '').toLowerCase().includes(t) && (o.out || '').toLowerCase() !== t) return false; }
  return !q || [o.id, pn(o.who), outOf(o), o.out || '', phOf(o), ...o.lines.map(l => l.sku)].join(' ').toLowerCase().includes(q); };
const wkDays = () => { const L = [], fr = (S.ST.week && S.ST.week.from) || today(); for (let d = new Date(fr + 'T00:00:00Z'); ; d = new Date(+d + 864e5)) { const k = d.toISOString().slice(0, 10); if (k > today()) break; L.push(k); if (L.length > 10) break; } return L; };
const dOpts = v => [['today', 'Hôm nay'], ['yday', 'Hôm qua'], ['all', 'Cả tuần'], ...wkDays().reverse().map(k => ['d:' + k, k.slice(8, 10) + '/' + k.slice(5, 7)])].map(([k, n]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${n}</option>`).join('');
const tbar = () => `<div class="seg">${[['today', 'Hôm nay'], ['yday', 'Hôm qua'], ['all', 'Cả tuần']].map(([k, n]) => `<button class="${dSel() === k ? 'on' : ''}" data-a="fd" data-v="${k}">${n}</button>`).join('')}</div><input type="date" id="fdd" class="fdd ${dSel().startsWith('d:') ? 'on' : ''}" value="${dSel().startsWith('d:') ? dSel().slice(2) : ''}" min="${(S.ST.week && S.ST.week.from) || ''}" max="${today()}" title="Chọn 1 ngày">`;
const fsel = () => { if (isSR()) return ''; const f = F();
  const P = S.ST.people.filter(p => !f.ss || p.g === SSG[f.ss][1]).filter(p => p.g !== 'SubD' || f.ss === 'sd');
  const outs = [...new Set(mineOrders().map(o => outOf(o)).filter(Boolean))].sort();
  return `<select id="fss" class="fsel ${f.ss ? 'on' : ''}"><option value="">SS: tất cả</option>${Object.entries(SSG).map(([k, [n]]) => `<option value="${k}" ${f.ss === k ? 'selected' : ''}>${k === 'sd' ? 'SubD' : 'SS ' + n}</option>`).join('')}</select>
   <select id="fsr" class="fsel ${f.sr ? 'on' : ''}"><option value="">SR/DSM: tất cả</option>${P.map(p => `<option value="${esc(p.k)}" ${f.sr === p.k ? 'selected' : ''}>${esc(p.n)}</option>`).join('')}</select>
   <input id="fout" class="fsel ${f.out ? 'on' : ''}" list="foutL" placeholder="Outlet" value="${esc(f.out || '')}"><datalist id="foutL">${outs.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
   ${f.ss || f.sr || f.out || f.q ? '<button class="lnk" data-a="fclr">✕ bỏ lọc</button>' : ''}`; };
const fN = () => { const f = F(); return [f.ss, f.sr, f.out, dSel() !== 'today' ? 1 : 0].filter(Boolean).length; };
const bar = (extra = '', noCh) => `${noCh ? '' : chBar()}<div class="tools fbar"><b class="fb-t">Lọc tổng</b><input type="search" id="fq" placeholder="Tìm outlet, SR, mã đơn, SKU" value="${esc(F().q || '')}"><button class="btn s fmb ${fN() ? 'on' : ''}" data-a="fmore">⚲ Lọc${fN() ? ' · ' + fN() : ''}</button>
  <div class="fmore ${S.UI.fopen ? 'on' : ''}">${tbar()}${fsel()}</div>${extra}</div>`;
on('fmore', () => { S.UI.fopen = !S.UI.fopen; rerender(); });
on('fclr', () => { Object.assign(F(), { ss: '', sr: '', out: '', q: '' }); rerender(); });
document.addEventListener('change', e => { const t = e.target, f = F();
  if (t.id === 'fss') { f.ss = t.value; if (f.sr && f.ss && grpOf(f.sr) !== SSG[f.ss][1]) f.sr = ''; rerender(); }
  else if (t.id === 'fsr') { f.sr = t.value; rerender(); }
  else if (t.id === 'fout') { f.out = t.value.trim(); rerender(); }
  else if (t.dataset && t.dataset.cd) { (f.cd = f.cd || {})[t.dataset.cd] = t.value; rerender(); } });
document.addEventListener('change', e => { if (e.target.id === 'fdd') { F().d = e.target.value ? 'd:' + e.target.value : 'today'; F().cd = {}; rerender(); } });
on('nv', el => { S.UI.nv = el.dataset.v; rerender(); });
on('fd', el => { F().d = el.dataset.v; F().cd = {}; rerender(); });
on('fst', el => { F().st = F().st === el.dataset.v ? '' : el.dataset.v; rerender(); });
document.addEventListener('input', e => { if (e.target.id === 'fq') { F().q = e.target.value; const p = e.target.selectionStart; rerender(); const i = $('#fq'); if (i) { i.focus(); i.setSelectionRange(p, p); } } });

/* ---------- NPP: bảng đơn ---------- */
const COLS = [['pend', '① Chờ duyệt', 'amber'], ['tokey', '② Đã duyệt · chờ key', 'blue'], ['keyed', '③ Đã key', 'green'], ['bad', 'Bị chặn · từ chối', 'red']];
const mini = o => card(o);
export function viewBoard(main) { if (MOB()) return mOrders(main, 'npp');
  const nv = S.UI.nv || 'list'; const A0 = mineOrders().filter(o => o.st !== 'cancel' && hit(o)); const L = A0.filter(o => inDay(o));
  const vt = `<div class="seg">${[['list', '☰ Danh sách'], ['col', '▥ Theo cột']].map(([k, n]) => `<button class="${(S.UI.nv || 'list') === k ? 'on' : ''}" data-a="nv" data-v="${k}">${n}</button>`).join('')}</div>`;
  if ((S.UI.nv || 'list') === 'list' || document.body.classList.contains('mob')) { const cnt = k => L.filter(o => stage(o) === k).length; const M = L.filter(o => !F().st || stage(o) === F().st).sort((a, b) => (stage(a) === 'pend') - (stage(b) === 'pend') ? (stage(b) === 'pend') - (stage(a) === 'pend') : b.at.localeCompare(a.at));
    main.innerHTML = bar(vt) + `<div class="tools"><div class="seg">${[['', 'Tất cả', L.length], ['pend', '① Chờ duyệt', cnt('pend')], ['tokey', '② Chờ key', cnt('tokey')], ['keyed', '③ Đã key', cnt('keyed')], ['bad', 'Bị chặn', cnt('bad')]].map(([k, n, c]) => `<button class="${(F().st || '') === k ? 'on' : ''}" data-a="fst" data-v="${k || F().st || ''}">${n} ${c}</button>`).join('')}</div><span class="mu sm">Duyệt = trừ số chia + tồn kho · Báo key → sales key → NPP thấy Đã key · Trả hàng = cộng lại</span></div>` + olist(M, true, true); return; }
  main.innerHTML = bar(vt + `<span class="mu sm">Duyệt = trừ chia + kho · Báo key → sales key · Trả hàng = cộng lại</span>`) + `<div class="board">${COLS.map(([k, n, c]) => { const cd = (F().cd || {})[k] || dSel(); const C = A0.filter(o => stage(o) === k && inDay(o, cd)).sort((a, b) => k === 'pend' || k === 'tokey' ? a.at.localeCompare(b.at) : b.at.localeCompare(a.at));
    return `<section class="col"><h3><i class="dot ${c}"></i>${n}<span class="cnt">${C.length}</span></h3><div class="cdf"><select data-cd="${k}" class="${cd !== dSel() ? 'on' : ''}">${dOpts(cd)}</select><span class="mu sm">${fmt(C.reduce((a, o) => a + qty(o), 0))} thùng</span></div><div class="cards">${C.map(mini).join('') || '<p class="mu pad">Trống</p>'}</div></section>`; }).join('')}</div>`;
}

/* ---------- SS / QL: tổng quan ---------- */
/* 12/12 · anh Thịnh: lọc cột Xử lý = Chờ duyệt · Chờ sales key · Đã key (dùng chung bộ lọc tiến trình F().st) */
const xlSel = () => `<select class="xls" title="Lọc Xử lý">${[['', 'Xử lý ▾ (tất cả)'], ['pend', 'Chờ duyệt'], ['tokey', 'Chờ sales key'], ['keyed', 'Đã key']].map(([k, n]) => `<option value="${k}" ${(F().st || '') === k ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
document.addEventListener('change', e => { if (!e.target.classList || !e.target.classList.contains('xls')) return; F().st = e.target.value || ''; rerender(); });
export function viewOverview(main) { if (MOB()) return mOrders(main, 'ss');
  const M = mineOrders(); const td = M.filter(o => o.at.startsWith(today()));
  const n = k => M.filter(o => stage(o) === k).length;
  const tile = (k, lab, v, c) => `<button class="kpi ${c} ${F().st === k ? 'on' : ''}" data-a="fst" data-v="${k}"><small>${lab}</small><b>${v}</b></button>`;
  const L = M.filter(o => inDay(o) && hit(o) && (!F().st || (F().st === 'ret' ? (o.st === 'ok' && (Object.keys(T.fin(o).ret).length || Object.keys(T.fin(o).short).length)) : stage(o) === F().st))).sort((a, b) => b.at.localeCompare(a.at));
  main.innerHTML = `${chBar()}<div class="kpis">${tile('pend', 'Chờ NPP duyệt', n('pend'), 'amber')}${tile('tokey', 'Đã duyệt, chờ key', n('tokey'), 'blue')}${tile('keyed', 'Đã key', n('keyed'), 'green')}${tile('bad', 'Bị chặn · từ chối', n('bad'), 'red')}${tile('ret', 'Có trả · giao thiếu', M.filter(o => o.st === 'ok' && (Object.keys(T.fin(o).ret).length || Object.keys(T.fin(o).short).length)).length, 'amber')}
    <div class="kpi"><small>Thùng đã duyệt hôm nay</small><b>${fmt(M.filter(o => o.st === 'ok' && (o.at2 || o.at).startsWith(today())).reduce((a, o) => a + qty(o), 0))}</b></div></div>
   ${bar(`<button class="btn s" data-a="csvOrders">Tải Excel</button>`, 1)}${F().st ? `<p class="mu sm">Đang lọc: <b>${F().st === 'ret' ? 'Có trả · giao thiếu' : STAGE[F().st]}</b> · <button class="lnk" data-a="fst" data-v="${F().st}">bỏ lọc</button></p>` : ''}
   ${MOB() ? olist(L, true) : ''}<div class="tbw ${MOB() ? 'hide' : ''}"><table class="tb list ov"><thead><tr><th class="c-at">Thời gian · Mã đơn</th><th class="c-sr">Sales</th><th class="c-out">Outlet</th><th class="sdt c-ph">SĐT</th><th class="c-sku">SKU · số thùng</th><th class="n c-q">Tổng thùng</th><th class="c-st">Tiến trình đơn</th><th class="c-nt">Ghi chú · trả hàng</th><th class="xlf c-act">${xlSel()}</th></tr></thead><tbody>
   ${L.slice(0, 400).map(o => { const f = T.fin(o); const ex = [...Object.entries(f.ret).map(([k, q]) => 'Trả ' + (k === '?' ? '' : k + ' ') + q), ...Object.entries(f.short).map(([k, q]) => 'Thiếu ' + k + ' ' + q)].join(', ');
     return `<tr data-a="open" data-id="${o.id}"><td class="nw">${when(o.at)}<div class="mu sm">${o.id}</div></td><td class="nw">${esc(pn(o.who))}</td><td><b>${esc(outOf(o) || '—')}</b></td><td class="nw sdt">${esc(phOf(o))}</td><td class="sm">${o.lines.map(l => `${esc(l.sku)} <b>${fmt(l.q)}</b>`).join(' · ')}</td><td class="n"><b>${fmt(qty(o))}</b></td><td>${phases(o, true)}</td><td class="sm">${[o.st === 'rej' ? esc(o.why || '') : esc(ex), lastNote(o) ? '📝 ' + esc(lastNote(o).txt) : ''].filter(Boolean).join('<br>')}</td><td class="acts" data-stop="1">${actions(o)}</td></tr>`; }).join('') || `<tr><td colspan="9" class="empty">Không có đơn${F().d === 'today' ? ' hôm nay · bấm Cả tuần để xem thêm' : ''}</td></tr>`}</tbody></table></div>`;
}
on('csvOrders', () => { const st = { ok: 'Đã duyệt', pend: 'Chờ duyệt', blk: 'Bị chặn', rej: 'Từ chối', cancel: 'Đã huỷ' };
  csv('don-hang-TG3-' + today() + '.csv', [['Mã đơn', 'Ngày giờ', 'SR', 'Nhóm', 'Mã outlet', 'Outlet', 'SĐT', 'SKU', 'Thùng', 'Key lúc', 'Trả', 'Giao thiếu', 'Trạng thái', 'Tình trạng', 'Lý do / ghi chú', 'Note'],
    ...mineOrders().flatMap(o => { const f = T.fin(o); const P = S.ST.people.find(p => p.k === o.who) || {}; return o.lines.map(l => [o.id, o.at, pn(o.who), P.g || '', o.out || '', outOf(o), phOf(o), l.sku, l.q, l.k || '', (l.r || 0) - (f.short[l.sku] || 0), f.short[l.sku] || 0, st[o.st], f.t, o.why || '', (o.notes || []).map(n => n.at.slice(5, 16) + ' ' + n.txt).join(' | ')]); })]); });

/* ---------- SR: đơn của tôi ---------- */
/* 09/12 · SR: một bảng theo SKU (Số chia → Đã duyệt → Đang chờ → Còn được lên · Kho NPP) + nút Lên đơn dạng form, rồi danh sách đơn. */
const AAK = ['HS25', 'HSC', 'HSB', 'LMC', 'TS25', 'TSS', 'TS'];
const MOB = () => document.body.classList.contains('mob');
export function viewMine(main) {
  const A = agg(), w = S.ME.who;
  if (MOB()) return mMine(main, A, w);
  const M = mineOrders().filter(o => hit(o) && (!F().st || stage(o) === F().st)).sort((a, b) => b.at.localeCompare(a.at));
  const all = mineOrders(); const cnt = k => all.filter(o => stage(o) === k).length;
  const SK = S.ST.skus.filter(s => !isFree(s.k) || (A.xuat[w][s.k] || A.giu[w][s.k]));
  const DM = {}; for (const a of S.ST.adj) { if ((a.src === 'dms' || a.src === 'dmsgap') && a.from === w) DM[a.sku] = (DM[a.sku] || 0) + a.q; if (a.src === 'dmsgap' && a.to === w) DM[a.sku] = (DM[a.sku] || 0) - a.q; }   /* 12/12 · bán ngoài app theo hệ thống, cập nhật mỗi lần nạp số hệ thống (gồm trước khi dùng app) */
  const row = (lab, ks, cls) => { const sm = f => ks.reduce((t, k) => t + (isFree(k) ? 0 : f(k)), 0);
    const ch = sm(k => A.chia[w][k] + (DM[k] || 0)), dm = sm(k => DM[k] || 0), da = sm(k => A.xuat[w][k] - A.tra[w][k]), gi = sm(k => A.giu[w][k]), co = sm(k => A.con(w, k));
    const one = ks.length === 1 ? ks[0] : null, fr = one && isFree(one);
    const kho = one ? A.kho[one].con : null;
    return `<tr class="${cls || ''}" ${one ? `data-a="cell" data-w="${esc(w)}" data-s="${esc(one)}"` : ''}><td class="nw"><b>${esc(lab)}</b></td>
      <td class="n">${fr ? '<span class="mu">tự do</span>' : fmt(ch)}</td><td class="n mu">${dm ? fmt(dm) : '·'}</td><td class="n">${fmt(fr ? A.xuat[w][one] - A.tra[w][one] : da)}</td><td class="n ${gi || (fr && A.giu[w][one]) ? 'amber-t' : ''}">${gi || (fr && A.giu[w][one]) ? '⏳' + fmt(fr ? A.giu[w][one] : gi) : '<span class="mu">·</span>'}</td>
      <td class="n big2 ${fr ? 'mu' : co < 0 ? 'red-t' : ch > 0 && co < ch * 0.1 ? 'amber-t' : 'green-t'}">${fr ? 'tự do' : fmt(co)}</td>
      <td class="n ${kho != null && kho <= 0 && A.kho[one].set !== false ? 'red-t' : 'mu'}">${kho == null ? '' : A.kho[one].set === false ? 'chưa nhập' : fmt(kho)}</td></tr>`; };
  const aa = SK.filter(s => AAK.includes(s.k)).map(s => s.k), bb = SK.filter(s => !AAK.includes(s.k)).map(s => s.k);
  main.innerHTML = `<div class="mhead"><div><h3 class="sec" style="margin:0">Số chia tuần ${S.ST.week ? dshort(S.ST.week.from) + '–' + dshort(S.ST.week.to) : ''} · NPP TG3</h3>
     <p class="mu sm" style="margin:4px 0 0">Còn được lên = Đầu kỳ − Bán ngoài app (theo hệ thống, tự cập nhật mỗi lần có số mới) − Đã duyệt trong app − Đang chờ duyệt. Bấm 1 dòng để xem chi tiết.</p></div>
     <button class="btn p big-btn" data-a="newOrd">＋ Lên đơn</button></div>
   <div class="tbw fitw"><table class="tb sk fit"><thead><tr><th>SKU</th><th class="n">Đầu kỳ</th><th class="n">Bán ngoài app<br><span class="mu sm">Hệ thống ${(() => { const d = ((S.ST.dms || {}).asOf || {})[w] || ''; return d ? 'đến ' + dshort(d) : ''; })()}</span></th><th class="n">Đã duyệt<br><span class="mu sm">trong app</span></th><th class="n">Chờ NPP duyệt</th><th class="n">Còn lên<br><span class="mu sm">sau khi duyệt hết</span></th><th class="n">Kho NPP</th></tr></thead><tbody>
   ${SK.map(s => row(s.k, [s.k])).join('')}${row('AA', aa, 'tot')}${row('BB', bb, 'tot')}${row('TỔNG', [...aa, ...bb], 'tot')}</tbody></table></div>
`;
}


/* 09/12 · điện thoại: số chia dạng thẻ theo SKU · số to = còn được lên, dòng nhỏ = chia · DMS · đã duyệt · chờ · kho */
function mMine(main, A, w) {
  const DM = {}; for (const a of S.ST.adj) { if ((a.src === 'dms' || a.src === 'dmsgap') && a.from === w) DM[a.sku] = (DM[a.sku] || 0) + a.q; if (a.src === 'dmsgap' && a.to === w) DM[a.sku] = (DM[a.sku] || 0) - a.q; }   /* 12/12 · bán ngoài app (hệ thống) */
  const SK = S.ST.skus.filter(s => !isFree(s.k) || (A.xuat[w][s.k] || A.giu[w][s.k]));
  const sum = ks => ks.reduce((t, k) => t + (isFree(k) ? 0 : A.con(w, k)), 0);
  const aa = SK.filter(s => AAK.includes(s.k)).map(s => s.k), bb = SK.filter(s => !AAK.includes(s.k)).map(s => s.k);
  const it = s => { const k = s.k, fr = isFree(k), ch = A.chia[w][k] + (DM[k] || 0), co = A.con(w, k), da = A.xuat[w][k] - A.tra[w][k], gi = A.giu[w][k], kho = A.kho[k].con;
    const cls = fr ? 'mu' : co < 0 ? 'red-t' : ch > 0 && co < ch * 0.1 ? 'amber-t' : 'green-t';
    return `<button class="mk" data-a="cell" data-w="${esc(w)}" data-s="${esc(k)}"><span class="mk-k"><b>${esc(k)}</b><small>${fr ? 'tự do' : 'chia ' + fmt(ch)}${DM[k] ? ' · ngoài app ' + fmt(DM[k]) : ''}${da ? ' · duyệt ' + fmt(da) : ''}</small></span>${gi ? `<span class="mk-gi">⏳${fmt(gi)}<small>chờ duyệt</small></span>` : ''}${A.red[w][k] ? `<span class="mk-gi rd">${fmt(A.red[w][k])}<small>đơn đỏ</small></span>` : ''}
      <span class="mk-v ${cls}">${fr ? '—' : fmt(co)}<small>${gi ? 'còn sau duyệt' : 'còn lên'}</small></span><span class="mk-kho ${A.kho[k].set === false ? 'mu' : kho <= 0 ? 'red-t' : ''}">${A.kho[k].set === false ? '—' : fmt(kho)}<small>kho</small></span></button>`; };
  main.innerHTML = `<div class="mh2"><b>Số chia tuần ${S.ST.week ? dshort(S.ST.week.from) + '–' + dshort(S.ST.week.to) : ''}</b><span class="mu sm">Bấm SKU xem chi tiết</span></div>
   <div class="mtot"><div><small>AA còn lên</small><b class="${sum(aa) < 0 ? 'red-t' : ''}">${fmt(sum(aa))}</b></div><div><small>BB còn lên</small><b class="${sum(bb) < 0 ? 'red-t' : ''}">${fmt(sum(bb))}</b></div><div><small>Tổng</small><b>${fmt(sum([...aa, ...bb]))}</b></div></div>
   <div class="mkl"><div class="mkh">AA</div>${SK.filter(s => AAK.includes(s.k)).map(it).join('')}<div class="mkh">BB</div>${SK.filter(s => !AAK.includes(s.k)).map(it).join('')}</div>`;
}

/* ---------- form Lên đơn (SR) · 09/12: 1 màn hình, không cuộn (tablet ngang): trái = outlet, phải = số thùng AA | BB, chân = tổng + Gửi ---------- */
const nd = x => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();   /* tìm không dấu */
const mkRid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const newRid = () => { if (S.UI.no) S.UI.no.rid = mkRid(); };   /* đổi nội dung đơn → mã gửi mới; bấm gửi lại y nguyên (sau mất mạng) → giữ mã, không ra 2 đơn */
const NO = () => S.UI.no || (S.UI.no = { out: '', q: '', ph: '', L: {}, rid: mkRid() });
const PAN = () => document.getElementById('noPan');
function noOuts() { const q = nd(NO().q.trim()), w = S.ME.who;
  const L = S.OUTS.filter(o => o[3] === w).filter(o => !q || q.split(/\s+/).every(t => nd(o[0] + ' ' + o[1] + ' ' + (o[2] || '')).includes(t)));
  return { n: L.length, L: L.sort((a, b) => (!!a[4]) - (!!b[4]) || (b[3] === w) - (a[3] === w) || a[1].localeCompare(b[1])).slice(0, 7) }; }
function noLeft() { const n = NO(), w = S.ME.who, o = n.out && S.outById[n.out];
  if (o) return `<div class="nop-h">1 · Outlet</div><div class="pick"><div><b>${esc(o[1])}</b><div class="mu sm">${esc(o[0])} · ${esc(o[2] || '')}</div></div><button class="lnk" data-a="noOutX">Đổi</button></div>
    <label class="lb">SĐT outlet <span class="mu sm">(không bắt buộc)</span><input id="noPh" inputmode="tel" value="${esc(n.ph || (S.ST.phones || {})[n.out] || '')}"></label>
    <div id="noSumL">${noSumL()}</div>
    <p class="mu sm nop-tip">Gõ số thùng bên phải · Enter để xuống ô sau · ô đỏ = vượt số chia hoặc kho.</p>`;
  const r = noOuts();
  return `<div class="nop-h">1 · Chọn outlet</div><input id="noQ" placeholder="Gõ tên hoặc mã outlet (không cần dấu)" value="${esc(n.q)}" autocomplete="off">
    <div class="olist">${r.L.map((x, i) => `<button data-a="${x[4] ? 'o19' : 'noOut'}" data-v="${esc(x[0])}" class="${x[4] ? 'x19' : i === 0 && n.q ? 'first' : ''}"><b>${esc(x[1])}</b><span class="mu sm">${esc(x[0])} · ${x[4] ? 'NPP ' + esc(x[4]) + ' · không lên qua TG3' : esc(x[2] || '') + (x[3] === w ? ' · tuyến bạn' : '')}</span></button>`).join('') || '<p class="mu sm">Không thấy outlet trong tuyến của bạn. Outlet tuyến khác: nhờ SS hoặc NPP lên đơn.</p>'}</div>
    ${r.n > r.L.length ? `<p class="mu sm">+${r.n - r.L.length} outlet khác · gõ thêm để lọc · Enter chọn outlet đầu</p>` : ''}`; }
/* cột trái khi đã chọn outlet: tóm tắt đơn đang nhập + đơn gần nhất của outlet (lấy lại số) */
function noSumL() { const n = NO(); const L = Object.entries(n.L);
  const last = S.ST.orders.filter(o => o.out === n.out && !o.other && (o.st === 'ok' || o.st === 'pend')).sort((a, b) => b.at.localeCompare(a.at))[0];
  return `<div class="nop-h">Đơn này</div>${L.length ? `<div class="nop-ln">${L.map(([k, q]) => `<span><b>${esc(k)}</b> ${fmt(q)}</span>`).join('')}</div>` : '<p class="mu sm" style="margin:2px 0">Chưa nhập SKU nào</p>'}
    ${last ? `<div class="nop-h" style="margin-top:8px">Đơn gần nhất · ${when(last.at)}</div><div class="nop-ln mu">${last.lines.map(l => `<span>${esc(l.sku)} ${fmt(l.q)}</span>`).join('')}</div><button class="btn s" data-a="noRepeat" data-id="${esc(last.id)}">Lấy lại số đơn này</button>` : ''}`; }
on('noRepeat', el => { const o = S.ST.orders.find(x => x.id === el.dataset.id); if (!o) return; NO().L = Object.fromEntries(o.lines.map(l => [l.sku, l.q])); newRid(); noPaint(); });
function noCell(k) { const n = NO(), A = agg(), w = S.ME.who, fr = isFree(k), c = A.con(w, k), kh = A.kho[k].con, q = n.L[k] || 0;
  const bad = q > 0 && ((!fr && q > c) || q > kh);
  return { bad, html: `<td class="k" title="${esc((S.ST.skus.find(s => s.k === k) || {}).n || '')}"><b>${esc(k)}</b></td><td class="n ${!fr && c <= 0 ? 'red-t' : ''}">${fr ? 'tự do' : fmt(c)}</td><td class="n ${kh <= 0 ? 'red-t' : 'mu'}">${fmt(kh)}</td>` }; }
function noGrid(ks, lab) { return `<table class="tb noq2"><thead><tr><th>${lab}</th><th class="n">Còn chia</th><th class="n">Kho</th><th class="n">Thùng</th></tr></thead><tbody>${ks.map(k => { const c = noCell(k);
  return `<tr id="nor-${esc(k)}" class="${c.bad ? 'badr' : ''}">${c.html}<td class="n"><input class="qin" data-no="${esc(k)}" type="number" inputmode="numeric" min="0" value="${NO().L[k] || ''}"></td></tr>`; }).join('')}</tbody></table>`; }
function noFoot() { const n = NO(); const ck = check(S.ME.who, n.L); const sum = f => ck.lines.filter(f).reduce((t, l) => t + l.q, 0);
  const aa = sum(l => AAK.includes(l.sku)), bb = sum(l => !AAK.includes(l.sku)), tot = aa + bb, bad = ck.lines.filter(l => l.why.length).map(l => l.sku);
  const msg = !n.out ? 'Chọn outlet bên trái' : !tot ? 'Nhập số thùng' : ck.ok ? 'Đủ số chia và kho · NPP duyệt rồi mới trừ' : `Vượt số chia/kho: ${bad.join(', ')} · gửi vẫn được, đơn đỏ chờ NPP quyết (duyệt thì số âm)`;
  return `<div class="nop-sum"><span>AA <b>${fmt(aa)}</b></span><span>BB <b>${fmt(bb)}</b></span><span>Tổng <b>${fmt(tot)}</b> thùng</span></div><span class="sm ${ck.ok && n.out ? 'green-t' : tot && n.out ? 'red-t' : 'mu'}">${esc(msg)}</span>
    <button class="btn" data-a="noClose">Huỷ</button><button class="btn p" data-a="noSend" ${!tot || !n.out ? 'disabled' : ''}>Gửi đơn cho NPP</button>`; }
function noPaint() { const el = PAN(); if (!el) return; const ks = S.ST.skus.map(s => s.k).filter(k => !isFree(k) || NO().L[k]);
  const aa = ks.filter(k => AAK.includes(k)), bb = ks.filter(k => !AAK.includes(k)), fr = S.ST.skus.map(s => s.k).filter(k => isFree(k) && !NO().L[k]);
  el.innerHTML = `<div class="nop-in ${NO().out ? 'has-out' : ''}"><header><b>Lên đơn mới</b><span class="mu sm">NPP TG3 · tuần ${dshort(S.ST.week.from)}–${dshort(S.ST.week.to)}</span><button class="x" data-a="noClose" aria-label="Đóng">×</button></header>
    <div class="nop-b"><section class="nop-l" id="noL">${noLeft()}</section>
      <section class="nop-r"><div class="nop-h">2 · Số thùng</div><div class="nop-g">${noGrid(aa, 'AA')}${noGrid(bb.concat(fr), 'BB')}</div></section></div>
    <footer id="noFt">${noFoot()}</footer></div>`; }
function noLeftPaint(focusQ) { const l = document.getElementById('noL'); if (!l) return; l.closest('.nop-in')?.classList.toggle('has-out', !!NO().out); const a = document.activeElement, pos = a && a.id === 'noQ' ? a.selectionStart : null;
  l.innerHTML = noLeft(); if (focusQ || pos != null) { const q = document.getElementById('noQ'); if (q) { q.focus(); if (pos != null) q.setSelectionRange(pos, pos); } } }
function noRow(k) { const tr = document.getElementById('nor-' + k); if (!tr) return; const c = noCell(k); tr.classList.toggle('badr', c.bad); const inp = tr.querySelector('input'); const tds = tr.querySelectorAll('td'); const t = document.createElement('tr'); t.innerHTML = c.html; [...t.children].forEach((td, i) => tds[i].replaceWith(td)); void inp; }
const noFt = () => { const f = document.getElementById('noFt'); if (f) f.innerHTML = noFoot(); const l = document.getElementById('noSumL'); if (l) l.innerHTML = noSumL(); };
on('newOrd', async () => { S.UI.no = null; if (!S.OUTS.length) { try { S.OUTS = await S.NET.outlets(); S.outById = Object.fromEntries(S.OUTS.map(x => [x[0], x])); } catch (_) {} }
  let el = PAN(); if (!el) { el = document.createElement('div'); el.id = 'noPan'; el.className = 'nop'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); document.body.append(el); }
  el.hidden = false; noPaint(); setTimeout(() => document.getElementById('noQ')?.focus(), 40); });
on('noClose', () => { const el = PAN(); if (el) el.hidden = true; S.UI.no = null; });
on('noOut', el => { NO().out = el.dataset.v; NO().ph = ''; newRid(); noLeftPaint(); noFt(); setTimeout(() => document.querySelector('#noPan .qin')?.focus(), 30); });
on('noOutX', () => { NO().out = ''; NO().ph = ''; newRid(); noLeftPaint(true); noFt(); });
document.addEventListener('input', e => { if (!S.UI.no || !PAN() || PAN().hidden) return; const t = e.target;
  if (t.id === 'noQ') { NO().q = t.value; noLeftPaint(); }
  else if (t.id === 'noPh') { NO().ph = t.value; newRid(); }
  else if (t.dataset && t.dataset.no) { const v = Math.floor(+t.value || 0); if (v > 0) NO().L[t.dataset.no] = v; else delete NO().L[t.dataset.no]; newRid(); noRow(t.dataset.no); noFt(); } });
document.addEventListener('keydown', e => { const p = PAN(); if (!p || p.hidden) return;
  if (e.key === 'Escape') { A.noClose(); return; }
  if (e.key !== 'Enter') return; const t = e.target;
  if (t.id === 'noQ') { e.preventDefault(); const b = p.querySelector('.olist button[data-a=noOut]'); if (b) A.noOut(b); }
  else if (t.dataset && t.dataset.no) { e.preventDefault(); const L = [...p.querySelectorAll('.qin')]; const i = L.indexOf(t); if (L[i + 1]) L[i + 1].focus(); else p.querySelector('[data-a=noSend]')?.focus(); } });
on('noSend', async () => { const n = NO(); if (!n.out) return; const ck = check(S.ME.who, n.L);
  if (!ck.ok && !confirm('Có SKU vượt số chia hoặc kho. Đơn sẽ đỏ, NPP vẫn duyệt được (số chia/kho sẽ âm). Vẫn gửi?')) return;
  const r = await act('place', { out: n.out, ph: n.ph || '', lines: n.L, rid: n.rid }, x => x && x.st === 'pend' ? 'Đã gửi đơn ' + x.id + ' · chờ NPP duyệt' : 'Đơn ' + (x && x.id) + ' bị chặn');
  if (r) A.noClose(); });

/* 09/12 · SR: tab riêng "Đơn hàng" (anh Thịnh: tách khỏi Số chia · Lên đơn) */
export function viewMyOrders(main) { if (MOB()) return mOrders(main, 'sr');
  const all = mineOrders().filter(o => inDay(o) && hit(o)); const cnt = k => all.filter(o => stage(o) === k).length;
  const M = all.filter(o => !F().st || stage(o) === F().st).sort((a, b) => b.at.localeCompare(a.at));
  const tot = M.filter(o => o.st === 'ok').reduce((a, o) => a + qty(o), 0);
  main.innerHTML = `<div class="mhead"><div><h3 class="sec" style="margin:0">Đơn của tôi</h3><p class="mu sm" style="margin:2px 0 0">${M.length} đơn · đã duyệt ${fmt(tot)} thùng · bấm 1 dòng để xem chi tiết, trao đổi</p></div><button class="btn p big-btn" data-a="newOrd">＋ Lên đơn</button></div>
   ${bar()}<div class="tools"><div class="seg">${[['', 'Tất cả', all.length], ['pend', 'Chờ duyệt', cnt('pend')], ['tokey', 'Chờ key', cnt('tokey')], ['keyed', 'Đã key', cnt('keyed')], ['bad', 'Bị chặn', cnt('bad')]].map(([k, n, c]) => `<button class="${(F().st || '') === k ? 'on' : ''}" data-a="fst" data-v="${k || F().st || ''}">${n} ${c}</button>`).join('')}</div></div>
   ${olist(M, false, true)}`;
}
/* 09/12 · lọc theo cột kiểu Excel (bảng đơn máy tính): bấm ▾ ở tiêu đề cột → tick giá trị · Thùng = sắp xếp */
const NTG = o => { const f = T.fin(o), t = [];
  if (o.st === 'blk') t.push('Vượt · đơn đỏ'); if (o.st === 'rej') t.push('Từ chối'); if (Object.keys(f.ret).length) t.push('Có trả hàng'); if (Object.keys(f.short).length) t.push('Giao thiếu');
  if (lastNote(o)) t.push('Có note'); if (o.neg) t.push('Duyệt vượt'); if (!t.length) t.push('(Trống)'); return t; };
const CFV = { at: o => [o.at.slice(0, 8)], sr: o => [o.who], out: o => [outOf(o) || '—'], sku: o => o.lines.map(l => l.sku), st: o => [stage(o)], nt: NTG, act: o => { const g = stage(o); return ['pend', 'tokey', 'keyed'].includes(g) ? [g] : []; } };   /* 12/12 · lọc Xử lý: Chờ duyệt · Chờ sales key · Đã key */
const CFL = { at: k => k.slice(6, 8) + '/' + k.slice(3, 5), sr: k => pn(k), st: k => STAGE[k] || k, act: k => ({ pend: 'Chờ duyệt', tokey: 'Chờ sales key', keyed: 'Đã key' })[k] || k };
const CFN = { at: 'Thời gian · Mã đơn', sr: 'Sales', out: 'Outlet', sku: 'SKU · số thùng', q: 'Tổng thùng', st: 'Tiến trình đơn', nt: 'Ghi chú', act: 'Xử lý' };   /* 12/12 · tên cột rõ ràng */
const CF = () => (F().c = F().c || {});
const cfApply = M => { const c = CF(); let R = M.filter(o => Object.entries(c).every(([k, v]) => k === 'q' || !v || !v.length || CFV[k](o).some(x => v.includes(x))));
  if (c.q) R = R.slice().sort((a, b) => c.q === 'up' ? qty(a) - qty(b) : qty(b) - qty(a)); return R; };
const cth = (k, cls = '') => { const c = CF()[k], on = k === 'q' ? !!c : !!(c && c.length); return `<th class="c-${k} ${cls}"><button class="cfb ${on ? 'on' : ''}" data-a="cfo" data-k="${k}">${CFN[k]}<i>${on ? (k === 'q' ? (c === 'up' ? '↑' : '↓') : '●') : '▾'}</i></button></th>`; };
let CFM = [];   // đơn của bảng đang mở (trước lọc cột) để tính lựa chọn
const cfLab = (k, x) => CFL[k] ? CFL[k](x) : x;
function cfPaint(k, th) { let el = $('#cfp'); if (!el) { el = document.createElement('div'); el.id = 'cfp'; document.body.appendChild(el); }
  const c = CF(); let h;
  if (k === 'q') h = [['', 'Không sắp xếp'], ['down', 'Lớn → nhỏ'], ['up', 'Nhỏ → lớn']].map(([v, n]) => `<label class="cfi"><input type="radio" name="cfq" data-cq="${v}" ${(c.q || '') === v ? 'checked' : ''}> <span>${n}</span></label>`).join('');
  else { const cnt = {}; CFM.forEach(o => [...new Set(CFV[k](o))].forEach(x => cnt[x] = (cnt[x] || 0) + 1));
    const ks = Object.keys(cnt).sort((a, b) => k === 'at' ? b.localeCompare(a) : cfLab(k, a).localeCompare(cfLab(k, b), 'vi')); const v = c[k] || [];
    h = `${ks.length > 8 ? `<input class="cfs" placeholder="Tìm…" data-cs="1">` : ''}<div class="cfl">${ks.map(x => `<label class="cfi" data-t="${esc(cfLab(k, x).toLowerCase())}"><input type="checkbox" data-cv="${esc(x)}" ${v.includes(x) ? 'checked' : ''}> <span>${esc(cfLab(k, x))}</span><small>${cnt[x]}</small></label>`).join('') || '<p class="mu sm">Không có giá trị</p>'}</div>`; }
  el.innerHTML = `<div class="cfh"><b>Lọc ${CFN[k]}</b>${(k === 'q' ? c.q : (c[k] || []).length) ? `<button class="lnk" data-a="cfx" data-k="${k}">Bỏ lọc</button>` : ''}</div>${h}`; el.dataset.k = k;
  const r = th.getBoundingClientRect(); el.style.top = (r.bottom + 4) + 'px'; el.style.left = Math.max(8, Math.min(r.left, innerWidth - 268)) + 'px'; el.classList.add('on'); }
const cfClose = () => { const el = $('#cfp'); if (el) el.classList.remove('on'); };
const cfRe = k => { rerender(); const b = document.querySelector(`.cfb[data-k="${k}"]`); if (b) cfPaint(k, b); else cfClose(); };
on('cfo', el => { const p = $('#cfp'); if (p && p.classList.contains('on') && p.dataset.k === el.dataset.k) return cfClose(); cfPaint(el.dataset.k, el); });
on('cfx', el => { const k = el.dataset.k; if (k === 'q') CF().q = ''; else CF()[k] = []; cfRe(k); });
on('cfall', () => { F().c = {}; cfClose(); rerender(); });
document.addEventListener('change', e => { const p = $('#cfp'); if (!p || !p.contains(e.target)) return; const k = p.dataset.k, t = e.target;
  if (t.dataset.cq != null) { CF().q = t.dataset.cq; return cfRe(k); }
  if (t.dataset.cv != null) { const v = CF()[k] = (CF()[k] || []).filter(x => x !== t.dataset.cv); if (t.checked) v.push(t.dataset.cv); cfRe(k); } });
document.addEventListener('input', e => { if (!e.target.dataset || !e.target.dataset.cs) return; const q = e.target.value.toLowerCase(); $$('#cfp .cfi').forEach(l => l.style.display = l.dataset.t.includes(q) ? '' : 'none'); });
document.addEventListener('click', e => { const p = $('#cfp'); if (p && p.classList.contains('on') && !p.contains(e.target) && !e.target.closest('.cfb')) cfClose(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') cfClose(); });
window.addEventListener('scroll', e => { const p = $('#cfp'); if (p && e.target !== p && !(e.target.nodeType === 1 && p.contains(e.target))) cfClose(); }, true);
const cfN = () => Object.entries(CF()).filter(([k, v]) => k !== 'q' && v && v.length).length;

/* bảng đơn gọn: 1 đơn = 1 dòng (dùng cho SR; NPP/SS xem cùng kiểu ở tab Đơn hàng) */
function olist(M, who, act) {
  if (document.body.classList.contains('mob')) return `<div class="ocl">${M.slice(0, 200).map(o => card(o)).join('') || `<p class="empty">Không có đơn${dSel() === 'today' ? ' hôm nay · bấm Lọc → Cả tuần' : ''}</p>`}</div>${M.length > 200 ? `<p class="mu sm pad">Đang hiện 200/${M.length} đơn · lọc thêm</p>` : ''}`;
  CFM = M; const M0 = M.length; M = cfApply(M); const nf = cfN();
  return `${nf || CF().q ? `<p class="cfbar">Lọc theo cột: <b>${M.length}/${M0}</b> đơn${nf ? ' · ' + Object.entries(CF()).filter(([k, v]) => k !== 'q' && v && v.length).map(([k, v]) => `${CFN[k]}: ${v.slice(0, 3).map(x => esc(cfLab(k, x))).join(', ')}${v.length > 3 ? '…' : ''}`).join(' · ') : ''} <button class="lnk" data-a="cfall">✕ Bỏ hết lọc cột</button></p>` : ''}<div class="tbw"><table class="tb list ol"><thead><tr>${cth('at')}${who ? cth('sr') : ''}${cth('out')}${cth('sku')}${cth('q', 'n')}${cth('st')}${cth('nt')}${act ? cth('act') : ''}</tr></thead><tbody>
   ${M.slice(0, 300).map(o => { const f = T.fin(o); const ex = [...Object.entries(f.ret).map(([k, q]) => 'Trả ' + (k === '?' ? '' : k + ' ') + q), ...Object.entries(f.short).map(([k, q]) => 'Thiếu ' + k + ' ' + q)].join(', ');
     const nt = [o.st === 'rej' ? 'Từ chối: ' + (o.why || '') : o.st === 'blk' ? 'Vượt ' + o.lines.filter(l => l.why && l.why.length).map(l => l.sku + (l.why.includes('kho') ? ' (kho)' : ' (chia)')).join(', ') : '', ex, lastNote(o) ? '📝 ' + lastNote(o).txt : ''].filter(Boolean).join(' · ');
     return `<tr data-a="open" data-id="${o.id}" class="st-${o.st}"><td class="nw">${when(o.at)}<div class="mu sm">${o.id}</div></td>${who ? `<td class="nw">${esc(pn(o.who))}</td>` : ''}<td><b>${esc(outOf(o) || '—')}</b></td><td class="sm">${o.lines.map(l => `${esc(l.sku)} <b>${fmt(l.q)}</b>`).join(' · ')}</td><td class="n"><b>${fmt(qty(o))}</b></td><td>${phases(o, true)}</td><td class="sm ${o.st === 'blk' || o.st === 'rej' ? 'red-t' : ''}">${esc(nt)}${(o.st === 'blk' || o.st === 'rej') && isSR() && !act ? ` <button class="lnk" data-a="resend" data-id="${o.id}">Gửi lại</button>` : ''}</td>${act ? `<td class="acts">${actions(o)}</td>` : ''}</tr>`; }).join('') || `<tr><td colspan="8" class="empty">Không có đơn${dSel() === 'today' ? ' hôm nay · bấm Cả tuần để xem thêm' : ''}</td></tr>`}</tbody></table>${M.length > 300 ? `<p class="mu sm pad">Đang hiện 300/${M.length} đơn · lọc thêm để thu hẹp</p>` : ''}</div>`;
}
export { finLine };

/* ---------- 09/12 · ĐIỆN THOẠI: tab Đơn hàng gọn, dễ dùng (NPP · SR · SS dùng chung) ----------
   4 ô trạng thái (bấm để lọc) · 1 hàng tìm + ngày + lọc · danh sách thẻ, việc cần làm lên đầu, chia nhóm theo trạng thái */
const MST = [['pend', 'Chờ duyệt', 'amber'], ['tokey', 'Chờ key', 'blue'], ['keyed', 'Đã key', 'green'], ['bad', 'Đơn đỏ', 'red']];
const needMe = (o, role) => role === 'npp' ? (o.st === 'pend' || (o.st === 'blk' && !o.re) || (o.st === 'ok' && !o.kreq))
  : role === 'sr' ? ((o.st === 'ok' && o.kreq && !o.keyed) || ((o.st === 'blk' || o.st === 'rej') && !o.re)) : false;
function mOrders(main, role) {
  const f = F(); const all = mineOrders().filter(o => o.st !== 'cancel' && o.st !== 'del' && inDay(o) && hit(o));
  const cnt = k => all.filter(o => stage(o) === k), th = L => fmt(L.reduce((a, o) => a + qty(o), 0));
  const L = all.filter(o => !f.st || stage(o) === f.st).sort((a, b) => (needMe(b, role) - needMe(a, role)) || b.at.localeCompare(a.at));
  const todo = L.filter(o => needMe(o, role)), rest = L.filter(o => !needMe(o, role));
  const dsel = `<select id="mday" class="mday">${dOpts(dSel())}</select>`;
  const filt = role === 'sr' ? '' : `<button class="mflt ${fN() - (dSel() !== 'today' ? 1 : 0) ? 'on' : ''}" data-a="fmore" aria-label="Lọc">⚲${f.ss || f.sr || f.out ? '<i></i>' : ''}</button>`;
  main.innerHTML = `<div class="mo">${chBar()}
   <div class="mo-t">${MST.map(([k, n, c]) => { const C = cnt(k); return `<button class="mt ${c} ${f.st === k ? 'on' : ''}" data-a="fst" data-v="${k}"><b>${C.length}</b><span>${n}</span><small>${th(C)} th</small></button>`; }).join('')}</div>
   <div class="mo-s"><input type="search" id="fq" placeholder="Tìm outlet, mã đơn, SKU…" value="${esc(f.q || '')}">${dsel}${filt}</div>
   ${S.UI.fopen && role !== 'sr' ? `<div class="mo-f">${fsel()}</div>` : ''}
   ${f.st ? `<div class="mo-on">Đang xem: <b>${MST.find(x => x[0] === f.st)[1]}</b> <button class="lnk" data-a="fst" data-v="${f.st}">✕ Xem tất cả</button></div>` : ''}
   ${todo.length ? `<h4 class="mo-h"><i class="dot amber"></i>Cần bạn xử lý <span>${todo.length}</span></h4>${todo.slice(0, 150).map(o => cardM(o, role)).join('')}` : ''}
   ${rest.length ? `${todo.length ? `<h4 class="mo-h"><i class="dot grey"></i>Các đơn khác <span>${rest.length}</span></h4>` : ''}${rest.slice(0, 150).map(o => cardM(o, role)).join('')}` : ''}
   ${!L.length ? `<div class="mo-e"><b>Không có đơn</b><span>${dSel() === 'today' ? 'Hôm nay chưa có đơn · chọn ngày khác ở ô ngày' : 'Thử bỏ lọc hoặc chọn ngày khác'}</span></div>` : ''}
   <div class="mo-pad"></div></div>`;
}
document.addEventListener('change', e => { if (e.target.id === 'mday') { F().d = e.target.value; F().cd = {}; rerender(); } });
const SHORT = n => { const p = String(n || '').trim().split(/\s+/); return p.length > 1 ? p.slice(-1)[0] : n; };
function cardM(o, role) {
  const why = o.st === 'rej' ? 'NPP từ chối: ' + (o.why || '') : o.st === 'blk' ? (o.re ? 'Đã gửi lại thành ' + o.re : 'Vượt ' + o.lines.filter(l => l.why && l.why.length).map(l => l.sku + (l.why.includes('kho') ? ' (kho)' : ' (chia)')).join(', ')) : '';
  const f = T.fin(o); const ex = [...Object.entries(f.ret).map(([k, q]) => 'Trả ' + (k === '?' ? '' : k + ' ') + q), ...Object.entries(f.short).map(([k, q]) => 'Thiếu ' + k + ' ' + q)].join(' · ');
  const nt = lastNote(o); const n = S.ST.msgs.filter(m => m.th === 'o:' + o.id).length;
  return `<article class="ocm st-${o.st}" data-a="open" data-id="${o.id}">
   <div class="m1"><b>${esc(outOf(o) || '—')}</b><span>${when(o.at)}</span></div>
   <div class="m2">${o.lines.map(l => `<span class="sk">${esc(l.sku)} <b>${fmt(l.q)}</b>${l.k ? ' ✓' : ''}</span>`).join('')}<span class="tt">${fmt(qty(o))} th</span></div>
   <div class="m3">${stTag(o)}<span class="mu">${esc(SHORT(pn(o.who)))} · ${o.id.slice(-3)}${n ? ' · 💬 ' + n : ''}</span></div>
   ${why ? `<div class="m4 red-t">${esc(why)}</div>` : ''}${o.neg && o.st === 'ok' ? `<div class="m4 amber-t">Duyệt vượt: ${esc(o.neg.join(', '))}</div>` : ''}${ex ? `<div class="m4 amber-t">${esc(ex)}</div>` : ''}${nt ? `<div class="m4 mu">📝 ${esc(nt.txt)}</div>` : ''}
   ${actions(o)}</article>`;
}
