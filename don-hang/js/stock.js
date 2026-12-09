/* Số chia (bảng SR × SKU, SS chỉnh/chuyển) và Kho NPP (tồn, hàng về, kiểm kê). */
import { S, esc, fmt, when, dshort, $, isSR, isNPP, isSS, pn, idName, outName, agg, isFree, act, on, sheet, csv, toast, convOf, rerender } from './core.js?v=202612090336';

const GROUPS = ['Team Thịnh', 'Team Điệp', 'SubD', 'Khách sỉ'];
const SK = () => S.ST.skus;

/* ---------- số chia ---------- */
export function viewChia(main) {
  const A = agg(); const g = S.UI.f.g || 'Team Thịnh';
  const ppl = S.ST.people.filter(p => g === 'all' || p.g === g);
  const need = s => S.ST.people.reduce((a, p) => a + Math.max(0, A.con(p.k, s)), 0);
  const cell = (w, s) => { const v = A.con(w, s), ch = A.chia[w][s]; const free = isFree(s);
    const cls = free ? 'fr' : v < 0 ? 'red' : ch > 0 && v < ch * 0.1 ? 'amber' : '';
    return `<td class="c ${cls}"><button data-a="cell" data-w="${esc(w)}" data-s="${esc(s)}">${free ? fmt(A.xuat[w][s] - A.tra[w][s]) : v === 0 ? '·' : fmt(v)}</button></td>`; };
  main.innerHTML = `<div class="tools"><div class="seg">${[...GROUPS, 'all'].map(k => `<button class="${g === k ? 'on' : ''}" data-a="fg" data-v="${esc(k)}">${k === 'all' ? 'Tất cả' : k}</button>`).join('')}</div>
    ${isSS() ? '<button class="btn p s" data-a="chiaForm">Chỉnh / chuyển số chia</button>' : ''}<button class="btn s" data-a="csvChia">Tải Excel</button></div>
   <p class="mu sm">Số trong ô = <b>số chia còn lại</b> (đã trừ đơn đã duyệt và đang chờ). Đỏ: âm, đơn mới sẽ bị chặn · Cam: còn dưới 10%. Bấm ô để xem chi tiết.</p>
   <div class="tbw"><table class="tb mx"><thead><tr><th>Người bán</th>${SK().map(s => `<th class="n">${esc(s.k)}${isFree(s.k) ? '<br><span class="mu sm">tự do</span>' : ''}</th>`).join('')}</tr></thead><tbody>
   ${ppl.map(p => `<tr><td class="nw">${esc(p.n)}</td>${SK().map(s => cell(p.k, s.k)).join('')}</tr>`).join('')}
   <tr class="tot"><td>Kho NPP còn</td>${SK().map(s => `<td class="n"><b>${fmt(A.kho[s.k].con)}</b></td>`).join('')}</tr>
   <tr class="tot"><td>Kho − chia còn mọi người</td>${SK().map(s => { if (isFree(s.k)) return '<td class="n mu">–</td>'; const x = A.kho[s.k].con - need(s.k); return `<td class="n ${x < 0 ? 'red-t' : ''}">${x > 0 ? '+' : ''}${fmt(x)}</td>`; }).join('')}</tr></tbody></table></div>
   <h3 class="sec">Sổ số chia</h3><div class="log card">${S.ST.adj.slice().reverse().slice(0, 200).map(a => `<div><span class="mu">${dshort(a.at)} ${a.at.slice(11, 16)}</span> · ${a.from && a.to ? esc(pn(a.from)) + ' → ' + esc(pn(a.to)) : a.to ? 'Tăng cho ' + esc(pn(a.to)) : 'Trừ ' + esc(pn(a.from))} · <b>${esc(a.sku)} ${fmt(a.q)}</b> · ${esc(a.why || '')}${a.by ? ' · ' + esc(idName(a.by)) : ''}</div>`).join('') || '<p class="mu">Chưa có</p>'}</div>`;
}
on('fg', el => { S.UI.f.g = el.dataset.v; viewChia($('#main')); });
on('cell', el => cellSheet(el.dataset.w, el.dataset.s));
function cellSheet(w, s) {
  const A = agg(); const b = ((S.ST.base || {})[w] || {})[s] || 0;
  const ins = S.ST.adj.filter(a => a.to === w && a.sku === s), outs = S.ST.adj.filter(a => a.from === w && a.sku === s);
  const ol = S.ST.orders.filter(o => o.who === w && (o.st === 'ok' || o.st === 'pend') && o.lines.some(l => l.sku === s)).sort((a, b2) => b2.at.localeCompare(a.at));
  sheet(`${esc(pn(w))} · ${esc(s)}`, `<div class="calc"><div><span>Số chia đầu kỳ</span><b>${fmt(b)}</b></div>
     ${ins.map(a => `<div><span>+ ${a.from ? 'Nhận từ ' + esc(pn(a.from)) : 'Tăng'} · ${esc(a.why || '')}</span><b>+${fmt(a.q)}</b></div>`).join('')}${outs.map(a => `<div><span>− ${a.to ? 'Chuyển cho ' + esc(pn(a.to)) : ''} ${esc(a.why || '')}</span><b>−${fmt(a.q)}</b></div>`).join('')}
     <div><span>− Đã xuất qua app</span><b>−${fmt(A.xuat[w][s])}</b></div><div><span>+ Trả lại</span><b>+${fmt(A.tra[w][s])}</b></div><div><span>− Đang giữ (chờ duyệt)</span><b>−${fmt(A.giu[w][s])}</b></div>
     <div class="t"><span>Còn lại</span><b class="${A.con(w, s) < 0 ? 'red-t' : ''}">${fmt(A.con(w, s))}</b></div></div>
     <table class="tb"><thead><tr><th>Đơn</th><th>Outlet</th><th class="n">Thùng</th><th class="n">Trả</th></tr></thead><tbody>${ol.map(o => { const l = o.lines.find(x => x.sku === s); return `<tr data-a="open" data-id="${o.id}"><td>${o.id}<div class="mu sm">${when(o.at)}</div></td><td>${esc(o.out ? outName(o.out) : o.on || '')}</td><td class="n">${fmt(l.q)}</td><td class="n">${l.r ? fmt(l.r) : ''}</td></tr>`; }).join('') || '<tr><td colspan="4" class="empty">Chưa có đơn qua app</td></tr>'}</tbody></table>`,
    isSS() ? `<button class="btn p" data-a="chiaForm" data-w="${esc(w)}" data-s="${esc(s)}">Chỉnh / chuyển số chia</button>` : isSR() && !isFree(s) ? `<button class="btn p" data-a="askMore" data-s="${esc(s)}">Xin thêm số chia</button>` : '');
}
on('askMore', el => { S.UI.tab = 'chat'; S.UI.cv = convOf(S.ME.who); S.UI.drafts[S.UI.cv] = `Anh ơi, em xin thêm số chia ${el.dataset.s} tuần này. `; document.querySelector('[data-a=closeSheet]')?.click(); const i = document.getElementById('msgIn'); if (i) i.value = S.UI.drafts[S.UI.cv]; rerender(); setTimeout(() => document.getElementById('msgIn')?.focus(), 50); });
on('chiaForm', el => {
  const w = el.dataset.w || '', s = el.dataset.s || '';
  const opt = sel => GROUPS.map(g => `<optgroup label="${g}">${S.ST.people.filter(p => p.g === g).map(p => `<option value="${esc(p.k)}" ${p.k === sel ? 'selected' : ''}>${esc(p.n)}</option>`).join('')}</optgroup>`).join('');
  sheet('Chỉnh / chuyển số chia', `<div class="seg"><button class="on" data-a="cm" data-v="mv">Chuyển giữa 2 người</button><button data-a="cm" data-v="set">Tăng / giảm</button></div>
    <div id="cmMv"><label class="lb">Từ<select id="mvF">${opt(w)}</select></label><label class="lb">Sang<select id="mvT">${opt('')}</select></label></div>
    <div id="cmSet" hidden><label class="lb">Người bán<select id="scW">${opt(w)}</select></label></div>
    <label class="lb">SKU<select id="cS">${SK().filter(x => !isFree(x.k)).map(x => `<option ${x.k === s ? 'selected' : ''}>${esc(x.k)}</option>`).join('')}</select></label>
    <label class="lb">Số thùng <span class="mu sm" id="cHint">(chuyển đi)</span><input type="number" id="cQ" placeholder="VD: 20"></label>
    <label class="lb">Lý do (bắt buộc)<input id="cW" maxlength="200" placeholder="VD: Hậu đủ đơn, nhường cho Gia Bảo"></label>`,
    `<button class="btn" data-a="closeSheet">Thôi</button><button class="btn p" data-a="chiaDo">Ghi lại</button>`);
});
on('cm', el => { document.querySelectorAll('[data-a=cm]').forEach(b => b.classList.toggle('on', b === el)); const mv = el.dataset.v === 'mv'; $('#cmMv').hidden = !mv; $('#cmSet').hidden = mv; $('#cHint').textContent = mv ? '(chuyển đi)' : '(âm là giảm)'; });
on('chiaDo', async () => { const mv = !$('#cmMv').hidden; const q = Math.floor(+$('#cQ').value || 0), w = $('#cW').value.trim(), s = $('#cS').value;
  if (!q || (mv && q < 0)) { toast('Nhập số thùng'); return; } if (!w) { toast('Cần ghi lý do'); return; }
  const r = mv ? await act('mv', { from: $('#mvF').value, to: $('#mvT').value, sku: s, q, why: w }, 'Đã chuyển số chia') : await act('setChia', { who: $('#scW').value, sku: s, q, why: w }, 'Đã ghi số chia');
  if (r) document.querySelector('[data-a=closeSheet]').click(); });
on('csvChia', () => { const A = agg(); csv('so-chia-TG3.csv', [['Người bán', 'Nhóm', 'SKU', 'Số chia', 'Đã xuất', 'Trả', 'Đang giữ', 'Còn'], ...S.ST.people.flatMap(p => SK().map(s => [p.n, p.g, s.k, A.chia[p.k][s.k], A.xuat[p.k][s.k], A.tra[p.k][s.k], A.giu[p.k][s.k], isFree(s.k) ? 'tự do' : A.con(p.k, s.k)]))]); });

/* ---------- kho ---------- */
export function viewKho(main) {
  const A = agg(); const can = isNPP() || isSS(); const hasOpen = S.ST.stock.some(e => e.t === 'open');
  main.innerHTML = `${can ? `<div class="tools">${hasOpen ? '' : '<button class="btn p s" data-a="khoForm" data-v="open">Nhập tồn đầu</button>'}<button class="btn p s" data-a="khoForm" data-v="in">+ Hàng về</button><button class="btn s" data-a="khoForm" data-v="kk">Kiểm kê</button></div>` : ''}
   <div class="tbw"><table class="tb"><thead><tr><th>SKU</th><th class="n">Tồn đầu</th><th class="n">+ Hàng về</th><th class="n">± Kiểm kê</th><th class="n">− Xuất</th><th class="n">+ Trả</th><th class="n">− Đang giữ</th><th class="n">Còn đặt được</th></tr></thead><tbody>
   ${SK().map(s => { const K = A.kho[s.k]; const b = K.open + K.in; const cls = K.con <= 0 ? 'red-t' : b && K.con < b * 0.1 ? 'amber-t' : '';
     return `<tr><td><b>${esc(s.k)}</b><div class="mu sm">${esc(s.n)}</div></td><td class="n">${fmt(K.open)}</td><td class="n">${fmt(K.in)}</td><td class="n">${K.kk ? (K.kk > 0 ? '+' : '') + fmt(K.kk) : ''}</td><td class="n">${fmt(K.out)}</td><td class="n">${fmt(K.ret)}</td><td class="n">${fmt(K.giu)}</td><td class="n big ${cls}">${fmt(K.con)}</td></tr>`; }).join('')}</tbody></table></div>
   <h3 class="sec">Sổ kho</h3><div class="log card">${S.ST.stock.slice().reverse().map(e => `<div><span class="mu">${dshort(e.at)} ${e.at.slice(11, 16)}</span> · ${e.t === 'open' ? 'Tồn đầu' : e.t === 'in' ? 'Hàng về' : 'Kiểm kê'} · ${Object.entries(e.lines).map(([k, q]) => `<b>${esc(k)} ${q > 0 && e.t === 'kk' ? '+' : ''}${fmt(q)}</b>`).join(', ')} · ${esc(e.why || '')}</div>`).join('') || '<p class="mu">Chưa có</p>'}</div>`;
}
on('khoForm', el => {
  const k = el.dataset.v; const t = { open: 'Nhập tồn đầu (đếm thực tế)', in: 'Hàng về', kk: 'Kiểm kê: số đếm thực tế' }[k];
  sheet(t, `<p class="mu sm">${k === 'kk' ? 'Đếm cả hàng của đơn đang chờ. Chỉ nhập SKU đã đếm; lệch so với sổ được ghi thành điều chỉnh.' : k === 'in' ? 'Nhập số thùng từng SKU về kho.' : 'Nhập một lần khi bắt đầu dùng app.'}</p>
    <table class="tb"><tbody>${SK().map(s => `<tr><td><b>${esc(s.k)}</b> <span class="mu sm">${esc(s.n)}</span></td><td class="n"><input class="num" type="number" min="0" data-k="${esc(s.k)}" placeholder="0"></td></tr>`).join('')}</tbody></table>
    ${k === 'in' ? '<label class="lb">Ghi chú<input id="kW" maxlength="200" placeholder="Số phiếu nhập, xe về lúc…"></label>' : ''}`,
    `<button class="btn" data-a="closeSheet">Thôi</button><button class="btn p" data-a="khoDo" data-v="${k}">Lưu</button>`);
});
on('khoDo', async el => { const k = el.dataset.v; const L = {}; document.querySelectorAll('#sh [data-k]').forEach(i => { if (i.value.trim() !== '') L[i.dataset.k] = Math.floor(+i.value); });
  if (!Object.keys(L).length) { toast('Nhập ít nhất 1 SKU'); return; }
  let ok = true;
  if (k === 'kk') { for (const [sku, q] of Object.entries(L)) { const r = await act('kk', { sku, q }); if (!r) { ok = false; break; } } if (ok) toast('Đã ghi kiểm kê', 'ok'); }
  else ok = !!(await act(k === 'in' ? 'stockIn' : 'stockOpen', { lines: Object.fromEntries(Object.entries(L).filter(([, q]) => q > 0)), why: ($('#kW') || {}).value || '' }, 'Đã lưu'));
  if (ok) document.querySelector('[data-a=closeSheet]').click(); });
