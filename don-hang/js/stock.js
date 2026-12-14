/* Số chia (bảng SR × SKU, SS chỉnh/chuyển) và Kho NPP (tồn, hàng về, kiểm kê). */
import { S, T, esc, fmt, when, dshort, $, isSR, isNPP, isSS, pn, idName, outName, agg, isFree, act, on, sheet, csv, toast, convOf, rerender, MYG } from './core.js?v=202612140908';

const GROUPS = ['Team Thịnh', 'Team Điệp', 'SubD'];
const SK = () => S.ST.skus;

/* ---------- số chia ---------- */
export function viewChia(main) {
  const A = agg(); const GS = MYG() ? [MYG(), 'SubD'] : [...GROUPS, 'all']; let g = S.UI.f.g || MYG() || 'Team Thịnh'; if (!GS.includes(g)) g = GS[0];   /* 12/12 · SS chỉ thấy team mình */
  const ppl = S.ST.people.filter(p => g === 'all' || p.g === g);
  const need = s => S.ST.people.reduce((a, p) => a + Math.max(0, A.con(p.k, s)), 0);
  const cell = (w, s) => { const v = A.con(w, s), ch = A.chia[w][s]; const free = isFree(s);
    const cls = free ? 'fr' : v < 0 ? 'red' : ch > 0 && v < ch * 0.1 ? 'amber' : '';
    const gi = A.giu[w][s];   /* 09/12 · đơn đang chờ NPP duyệt: đã trừ sẵn trong số còn, hiện riêng để ae canh */
    return `<td class="c ${cls}"><button data-a="cell" data-w="${esc(w)}" data-s="${esc(s)}">${free ? fmt(A.xuat[w][s] - A.tra[w][s]) : v === 0 ? '·' : fmt(v)}${gi ? `<i class="gi">⏳${fmt(gi)}</i>` : ''}${A.red[w][s] ? `<i class="gi rd">đỏ ${fmt(A.red[w][s])}</i>` : ''}</button></td>`; };
  main.innerHTML = `<div class="tools"><div class="seg">${GS.map(k => `<button class="${g === k ? 'on' : ''}" data-a="fg" data-v="${esc(k)}">${k === 'all' ? 'Tất cả' : k}</button>`).join('')}</div>
    ${isSS() ? '<button class="btn p s" data-a="chiaForm">Chỉnh / chuyển số chia</button>' : ''}<button class="btn s" data-a="csvChia">Tải Excel</button></div>
   <p class="mu sm">Số trong ô = <b>còn lên được sau khi NPP duyệt hết đơn đang chờ</b> · <i class="gi">⏳ số</i> = thùng đang chờ NPP duyệt (đã trừ sẵn) · <i class="gi rd">đỏ số</i> = đơn vượt chờ NPP quyết (chưa trừ, NPP duyệt thì trừ tiếp). Đỏ: âm · Cam: dưới 10%. Bấm ô xem chi tiết.</p>
   <div class="tbw fitw"><table class="tb mx fit"><thead><tr><th>Người bán</th>${SK().map(s => `<th class="n">${esc(s.k)}${isFree(s.k) ? '<br><span class="mu sm">tự do</span>' : ''}</th>`).join('')}</tr></thead><tbody>
   ${ppl.map(p => `<tr><td class="nw">${esc(p.n)}</td>${SK().map(s => cell(p.k, s.k)).join('')}</tr>`).join('')}
   <tr class="tot"><td>Đang chờ NPP duyệt</td>${SK().map(s => { const x = ppl.reduce((a, p) => a + A.giu[p.k][s.k], 0); return `<td class="n ${x ? 'amber-t' : 'mu'}">${x ? fmt(x) : '·'}</td>`; }).join('')}</tr>
   <tr class="tot"><td>Đơn đỏ chờ NPP quyết</td>${SK().map(s => { const x = ppl.reduce((a, p) => a + A.red[p.k][s.k], 0); return `<td class="n ${x ? 'red-t' : 'mu'}">${x ? fmt(x) : '·'}</td>`; }).join('')}</tr>
   <tr class="tot"><td>Kho NPP còn</td>${SK().map(s => `<td class="n">${A.kho[s.k].set === false ? '<span class="mu">—</span>' : `<b>${fmt(A.kho[s.k].con)}</b>`}</td>`).join('')}</tr>
   <tr class="tot"><td title="Kho NPP còn − tổng số chia còn của mọi người (14/12: rút gọn nhãn để không che số)">Kho − chia còn</td>${SK().map(s => { if (isFree(s.k)) return '<td class="n mu">–</td>'; const x = A.kho[s.k].con - need(s.k); return `<td class="n ${x < 0 ? 'red-t' : ''}">${x > 0 ? '+' : ''}${fmt(x)}</td>`; }).join('')}</tr></tbody></table></div>
   ${dmsBox()}<h3 class="sec">Sổ số chia</h3><div class="log card">${S.ST.adj.slice().reverse().slice(0, 200).map(a => `<div><span class="mu">${dshort(a.at)} ${a.at.slice(11, 16)}</span> · ${a.from && a.to ? esc(pn(a.from)) + ' → ' + esc(pn(a.to)) : a.to ? 'Tăng cho ' + esc(pn(a.to)) : 'Trừ ' + esc(pn(a.from))} · <b>${esc(a.sku)} ${fmt(a.q)}</b> · ${esc(a.why || '')}${a.by ? ' · ' + esc(idName(a.by)) : ''}</div>`).join('') || '<p class="mu">Chưa có</p>'}</div>`;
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
  sheet('Chỉnh / chuyển số chia', `<div class="todo-box">👉 Chọn kiểu → chọn người, SKU → nhập <b>số thùng</b> và <b>lý do</b> ở ô vàng → bấm <b>Ghi lại</b></div><div class="seg"><button class="on" data-a="cm" data-v="mv">Chuyển giữa 2 người</button><button data-a="cm" data-v="set">Tăng / giảm</button></div>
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
/* 09/12 · Kho 1 màn hình (anh Thịnh): sổ kho lên trên · 1 bảng theo SKU = tồn kho NPP + số chia còn từng sales + kho đủ/thiếu so với số chia còn */
const shortN = (p, all) => { const w = p.n.split(' '); const a = w.slice(-1)[0]; return all.filter(x => x.n.split(' ').slice(-1)[0] === a).length > 1 ? w.slice(-2).join(' ') : a; };
const stLine = e => `<span class="mu">${dshort(e.at)} ${e.at.slice(11, 16)}</span> <span class="kt ${e.t}">${e.t === 'open' ? 'Tồn đầu' : e.t === 'in' ? 'Hàng về' : 'Kiểm kê'}</span> ${Object.entries(e.lines).map(([k, q]) => `<b>${esc(k)} ${q > 0 && e.t === 'kk' ? '+' : ''}${fmt(q)}</b>`).join(', ')}${e.why ? ' · <span class="mu">' + esc(e.why) + '</span>' : ''}`;
export function viewKho(main) {
  const A = agg(); const can = isNPP() || isSS(); const noSet = SK().filter(s => A.kho[s.k] && A.kho[s.k].set === false).map(s => s.k), hasOpen = !noSet.length;   /* 09/12 · còn SKU chưa có sổ kho thì vẫn cho nhập tồn đầu */
  const sr = isSR();   /* 12/12 · sales cũng xem Tồn kho: chỉ thấy kho NPP + số chia còn của chính mình (máy sales không có số chia người khác) */
  const team = sr ? S.ST.people.filter(p => p.k === S.ME.who) : S.ST.people.filter(p => p.g !== 'SubD'), subs = sr ? [] : S.ST.people.filter(p => p.g === 'SubD');
  const cpos = (w, k) => Math.max(0, A.con(w, k));
  const R = SK().map(s => { const K = A.kho[s.k]; const fr = isFree(s.k); const need = fr ? null : (sr ? team : S.ST.people).reduce((a, p) => a + cpos(p.k, s.k), 0); return { s, K, fr, need, gap: fr || sr ? null : K.con - need }; });
  const out0 = R.filter(r => r.K.con <= 0).length, low = R.filter(r => { const b = r.K.open + r.K.in; return r.K.con > 0 && b && r.K.con < b * 0.1; }).length, short = R.filter(r => r.gap != null && r.gap < 0).length;
  const totK = R.reduce((a, r) => a + Math.max(0, r.K.con), 0);
  const led = S.ST.stock.slice().reverse();
  const cc = (w, k) => { const v = A.con(w, k); return `<td class="n c ${v < 0 ? 'red' : v === 0 ? 'z' : ''}" data-a="cell" data-w="${esc(w)}" data-s="${esc(k)}">${v === 0 ? '·' : fmt(v)}</td>`; };
  const subC = k => { const v = subs.reduce((a, p) => a + A.con(p.k, k), 0); return `<td class="n c ${v < 0 ? 'red' : v === 0 ? 'z' : ''}">${v === 0 ? '·' : fmt(v)}</td>`; };
  /* 09/12 · điện thoại: thẻ theo SKU · Còn (kho) · Kho − chia · bấm mở số chia còn của từng sales */
  if (document.body.classList.contains('mob')) { const op = S.UI.khOpen || '';
    main.innerHTML = `<div class="mtot"><div><small>Còn đặt được</small><b>${fmt(totK)}</b></div><div class="${out0 ? 'bad' : ''}"><small>SKU hết</small><b>${out0}</b></div><div class="${short ? 'bad' : ''}"><small>Kho thiếu</small><b>${short}</b></div><div class="${low ? 'warn' : ''}"><small>Dưới 10%</small><b>${low}</b></div></div>
     ${noSet.length ? `<div class="kh-warn">⚠ <b>${noSet.length} SKU chưa nhập tồn đầu</b> (${esc(noSet.join(', '))}): đơn các SKU này chưa kiểm kho, chỉ kiểm số chia.${can ? ' Bấm <b>Tồn đầu</b> để nhập.' : ''}</div>` : ''}${can ? `<div class="mkb">${hasOpen ? '' : '<button class="btn kb" data-a="khoForm" data-v="open">▣ Tồn đầu</button>'}<button class="btn kb in" data-a="khoForm" data-v="in">＋ Hàng về</button><button class="btn kb kk" data-a="khoForm" data-v="kk">⚖ Kiểm kê</button><button class="btn kb ghost" data-a="csvKho" aria-label="Tải Excel">⬇</button></div>` : ''}
     <button class="mled" data-a="ledAll"><b>Sổ kho</b>${led.length ? stLine(led[0]) : '<span class="mu">Chưa có hàng về / kiểm kê</span>'}<span class="lnk">${led.length > 1 ? 'Xem cả (' + led.length + ') ›' : ''}</span></button>
     <div class="mkl">${R.map(({ s, K, fr, need, gap }) => { const b = K.open + K.in; const kcls = K.con <= 0 ? 'red-t' : b && K.con < b * 0.1 ? 'amber-t' : 'green-t';
       const det = [['Đầu', K.open], ['Về', K.in], ['KK', K.kk], ['Xuất', -K.out], ['Trả', K.ret], ['Giữ', -K.giu]].filter(x => x[1]).map(([n, v]) => `${n} ${v > 0 && n !== 'Đầu' ? '+' : ''}${fmt(v)}`).join(' · ') || 'chưa có tồn';
       return `<div class="mk2 ${op === s.k ? 'on' : ''}"><button class="mk" data-a="khOpen" data-v="${esc(s.k)}"><span class="mk-k"><b>${esc(s.k)}</b><small>${det}</small></span>
         <span class="mk-v ${K.set === false ? 'mu' : kcls}">${K.set === false ? '—' : fmt(K.con)}<small>${K.set === false ? 'chưa nhập tồn' : 'kho còn'}</small></span>${sr && !fr ? `<span class="mk-kho ${A.con(S.ME.who, s.k) < 0 ? 'red-t' : ''}">${fmt(A.con(S.ME.who, s.k))}<small>chia còn</small></span>` : `<span class="mk-kho ${gap == null ? 'mu' : gap < 0 ? 'red-t' : 'green-t'}">${gap == null ? 'tự do' : (gap > 0 ? '+' : '') + fmt(gap)}<small>${gap == null ? '' : gap < 0 ? 'thiếu' : 'dư'}</small></span>`}</button>
         ${op === s.k && !fr && !sr ? `<div class="mk-sc">${[...team, ...subs].map(p => { const v = A.con(p.k, s.k); return v ? `<button class="${v < 0 ? 'red-t' : ''}" data-a="cell" data-w="${esc(p.k)}" data-s="${esc(s.k)}">${esc(shortN(p, team))} <b>${fmt(v)}</b></button>` : ''; }).join('')}<span class="mu sm">Tổng chia còn ${fmt(need)}</span></div>` : ''}</div>`; }).join('')}</div>
     <p class="mu sm kh-note">Số xanh/đỏ bên phải = kho trừ số chia sales còn lên (đỏ = thiếu hàng). Bấm SKU xem chia còn từng sales.</p>`;
    return; }
  main.innerHTML = `<div class="kh-top">
     <div class="kh-kpi"><div><small>Còn đặt được</small><b>${fmt(totK)}</b><i>thùng</i></div><div class="${out0 ? 'bad' : ''}"><small>SKU hết hàng</small><b>${out0}</b></div><div class="${low ? 'warn' : ''}"><small>SKU dưới 10%</small><b>${low}</b></div><div class="${short ? 'bad' : ''}"><small>Kho thiếu so với chia</small><b>${short}</b><i>SKU</i></div></div>
     ${noSet.length ? `<div class="kh-warn">⚠ <b>${noSet.length} SKU chưa nhập tồn đầu</b> (${esc(noSet.join(', '))}): đơn các SKU này chưa kiểm kho, chỉ kiểm số chia.${can ? ' Bấm <b>Nhập tồn đầu</b>.' : ''}</div>` : ''}${can ? `<div class="kh-btn">${hasOpen ? '' : '<button class="btn kb" data-a="khoForm" data-v="open">▣ Nhập tồn đầu</button>'}<button class="btn kb in" data-a="khoForm" data-v="in">＋ Hàng về</button><button class="btn kb kk" data-a="khoForm" data-v="kk">⚖ Kiểm kê</button><button class="btn kb ghost" data-a="csvKho">⬇ Excel</button></div>` : `<div class="kh-btn"><button class="btn kb ghost" data-a="csvKho">⬇ Excel</button></div>`}
   </div>
   <div class="kh-led"><b class="kh-h">Sổ kho</b>${led.length ? `<div class="kh-ll">${led.slice(0, 4).map(e => `<div>${stLine(e)}</div>`).join('')}</div>${led.length > 4 ? `<button class="lnk" data-a="ledAll">Xem cả sổ (${led.length})</button>` : ''}` : '<span class="mu sm">Chưa có hàng về / kiểm kê</span>'}</div>
   <div class="tbw kh-tw"><table class="tb kh"><thead>
     <tr class="g"><th rowspan="2">SKU</th><th colspan="8" class="gk">KHO NPP (thùng)</th><th colspan="${team.length + 2}" class="gc">SỐ CHIA CÒN LẠI CỦA SALES · bấm ô xem chi tiết</th><th rowspan="2" class="n gd">Kho − chia</th></tr>
     <tr><th class="n">Tồn đầu</th><th class="n">+ Về</th><th class="n">± KK</th><th class="n">− Xuất</th><th class="n" title="NPP TG3 bán ngoài app theo số hệ thống, tính từ ngày tồn đầu">− Bán ngoài app</th><th class="n">+ Trả</th><th class="n">− Giữ</th><th class="n kc">Còn</th>${team.map(p => `<th class="n">${esc(shortN(p, team))}</th>`).join('')}<th class="n">SubD</th><th class="n kc">Tổng</th></tr></thead><tbody>
   ${R.map(({ s, K, fr, need, gap }) => { const b = K.open + K.in; const kcls = K.con <= 0 ? 'red-t' : b && K.con < b * 0.1 ? 'amber-t' : '';
     return `<tr><td class="nw" title="${esc(s.n)}"><b>${esc(s.k)}</b></td><td class="n">${fmt(K.open)}</td><td class="n">${K.in ? fmt(K.in) : '·'}</td><td class="n">${K.kk ? (K.kk > 0 ? '+' : '') + fmt(K.kk) : '·'}</td><td class="n">${K.out ? fmt(K.out) : '·'}</td><td class="n">${K.dms ? fmt(K.dms) : '·'}</td><td class="n">${K.ret ? fmt(K.ret) : '·'}</td><td class="n">${K.giu ? fmt(K.giu) : '·'}</td><td class="n kc ${K.set === false ? 'mu' : kcls}">${K.set === false ? '<span class="sm">chưa nhập</span>' : `<b>${fmt(K.con)}</b>`}</td>
       ${fr ? `<td class="n mu" colspan="${team.length + 2}">tự do · không giới hạn số chia</td>` : team.map(p => cc(p.k, s.k)).join('') + subC(s.k) + `<td class="n kc"><b>${fmt(need)}</b></td>`}
       <td class="n gd ${gap == null ? 'mu' : gap < 0 ? 'red-t' : 'green-t'}"><b>${gap == null ? '–' : (gap > 0 ? '+' : '') + fmt(gap)}</b>${gap != null && gap < 0 ? '<div class="sm">thiếu</div>' : ''}</td></tr>`; }).join('')}</tbody></table></div>
   <p class="mu sm kh-note">Còn = Tồn đầu + Về ± Kiểm kê − Xuất − Bán ngoài app (theo hệ thống, từ ngày tồn đầu) + Trả − Đang giữ (đơn chờ duyệt). Kho − chia: âm (đỏ) = kho không đủ cho phần số chia sales còn được lên → cần hàng về hoặc báo SS. Đỏ ở ô sales = vượt số chia.</p>`;
}
on('khOpen', el => { S.UI.khOpen = S.UI.khOpen === el.dataset.v ? '' : el.dataset.v; rerender(); });
on('ledAll', () => sheet('Sổ kho', `<div class="log">${S.ST.stock.slice().reverse().map(e => `<div>${stLine(e)}</div>`).join('')}</div>`, ''));
on('csvKho', () => { const A = agg(); csv('kho-so-chia-TG3.csv', [['SKU', 'Tồn đầu', 'Hàng về', 'Kiểm kê', 'Xuất', 'Trả', 'Đang giữ', 'Kho còn', ...S.ST.people.map(p => 'Chia còn ' + p.n), 'Tổng chia còn', 'Kho − chia'],
  ...SK().map(s => { const K = A.kho[s.k]; const fr = isFree(s.k); const need = fr ? '' : S.ST.people.reduce((a, p) => a + Math.max(0, A.con(p.k, s.k)), 0); return [s.k, K.open, K.in, K.kk, K.out, K.ret, K.giu, K.con, ...S.ST.people.map(p => fr ? 'tự do' : A.con(p.k, s.k)), need, fr ? '' : K.con - need]; })]); });
on('khoForm', el => {
  const k = el.dataset.v; const t = { open: 'Nhập tồn đầu (đếm thực tế)', in: 'Hàng về', kk: 'Kiểm kê: số đếm thực tế' }[k];
  sheet(t, `<div class="todo-box">👉 Nhập số thùng từng SKU ở <b>ô vàng</b> (SKU nào không có thì để trống) → bấm <b>Lưu</b></div><p class="mu sm">${k === 'kk' ? 'Đếm cả hàng của đơn đang chờ. Chỉ nhập SKU đã đếm; lệch so với sổ được ghi thành điều chỉnh.' : k === 'in' ? 'Nhập số thùng từng SKU về kho.' : 'Chỉ hiện SKU chưa có sổ kho. Nhập số đếm thực tế lúc bắt đầu.'}</p>
    <table class="tb"><tbody>${SK().filter(s => k !== 'open' || agg().kho[s.k].set === false).map(s => `<tr><td><b>${esc(s.k)}</b> <span class="mu sm">${esc(s.n)}</span></td><td class="n"><input class="num" type="number" min="0" data-k="${esc(s.k)}" placeholder="0"></td></tr>`).join('')}</tbody></table>
    ${k === 'in' ? '<label class="lb">Ghi chú<input id="kW" maxlength="200" placeholder="Số phiếu nhập, xe về lúc…"></label>' : ''}`,
    `<button class="btn" data-a="closeSheet">Thôi</button><button class="btn p" data-a="khoDo" data-v="${k}">Lưu</button>`);
});
on('khoDo', async el => { const k = el.dataset.v; const L = {}; document.querySelectorAll('#sh [data-k]').forEach(i => { if (i.value.trim() !== '') L[i.dataset.k] = Math.floor(+i.value); });
  if (!Object.keys(L).length) { toast('Nhập ít nhất 1 SKU'); return; }
  let ok = true;
  if (k === 'kk') { for (const [sku, q] of Object.entries(L)) { const r = await act('kk', { sku, q }); if (!r) { ok = false; break; } } if (ok) toast('Đã ghi kiểm kê', 'ok'); }
  else ok = !!(await act(k === 'in' ? 'stockIn' : 'stockOpen', { lines: Object.fromEntries(Object.entries(L).filter(([, q]) => k === 'open' ? q >= 0 : q > 0)), why: ($('#kW') || {}).value || '' }, 'Đã lưu'));
  if (ok) document.querySelector('[data-a=closeSheet]').click(); });

/* 09/12 · Đối chiếu hệ thống ↔ app (SS): DMS có mà app không = bán ngoài app → 1 nút trừ vào số chia; app có mà DMS chưa có = chưa key / hệ thống chưa cập nhật */
function dmsBox() { const D = S.ST.dms; if (!D || !D.sold) return '';
  const ppl = S.ST.people.filter(p => D.sold[p.k]); const has = new Set(S.ST.skus.map(s => s.k));
  const body = ppl.map(p => { const c = T.dmsCmp(S.ST, p.k); if (!c) return ''; const R = Object.entries(c.rows).filter(([, r]) => r.gap || r.need || r.out > 0);
    const need = R.filter(([k, r]) => has.has(k) && r.need).reduce((a, [, r]) => a + r.need, 0);
    return `<div class="dm-r"><div class="dm-h"><b>${esc(p.n)}</b><span class="mu sm">Hệ thống đến ${dshort(c.asOf)}</span>${!R.length ? '<span class="tag green">Khớp</span>' : ''}${need ? '<span class="tag amber">Đang cập nhật…</span>' : ''}</div>
     ${R.length ? `<div class="dm-l">${R.map(([k, r]) => `<span class="dm-i ${r.out > 0 ? 'out' : 'wait'}"><b>${esc(k)}</b> ${r.out > 0 ? `bán ngoài app <b>${fmt(r.out)}</b>${r.gap < r.out ? ` (outlet khác chưa key ${fmt(r.out - r.gap)})` : ''}${!has.has(k) ? ' · SKU không có số chia trong app' : r.done ? ` · đã trừ ${fmt(r.done)}` : ''}` : `app hơn hệ thống <b>${fmt(-r.gap)}</b> · chưa key / hệ thống chưa cập nhật`}</span>`).join('')}</div>` : ''}</div>`; }).join('');
  return `<h3 class="sec">Đối chiếu hệ thống <span class="mu sm" style="font-weight:400">· cập nhật ${esc(D.at || '')} · so đơn NPP đã duyệt trong app với số hệ thống</span></h3><div class="card dm">${body || '<p class="mu">Chưa có số hệ thống</p>'}</div>`; }
on('dmsGap', async el => { if (!confirm('Trừ phần bán ngoài app (theo hệ thống) vào số chia của người này?')) return; await act('dmsGap', { who: el.dataset.w }, x => x && x.msg ? x.msg : 'Đã cập nhật số chia theo hệ thống'); });
