/* 10/12 · Kiểm soát ngày (NPP, SS): mỗi khách trong ngày = đơn Sales (từ app) + số Tele (NPP nhập) → tổng.
   Mục tiêu: thấy ngay khách bị lên trùng giữa Sales và Tele. Số Tele vẫn trừ số chia của sales phụ trách outlet + trừ kho. */
import { S, esc, fmt, $, isSR, pn, outName, act, on, sheet, closeSheet, toast, today, dshort, SRS } from './core.js?v=202612120510';

const LIVE = o => o.st === 'ok' || o.st === 'pend';
const sum = x => Object.values(x).reduce((a, b) => a + b, 0);
const txt = x => Object.entries(x).filter(([, q]) => q).map(([k, q]) => `${k} ${fmt(q)}`).join(' · ');
function rows(day) {
  const M = new Map();
  const get = (key, name, who) => { if (!M.has(key)) M.set(key, { key, out: key.startsWith('on:') ? '' : key, name, who, s: {}, t: {}, ords: [], tele: null }); return M.get(key); };
  for (const o of S.ST.orders) { if (!LIVE(o) || o.at.slice(0, 10) !== day) continue;
    const r = get(o.out || 'on:' + (o.on || o.id), o.out ? outName(o.out) : (o.on || 'Khách mới'), o.who); r.ords.push(o);
    const B = o.ch === 'tele' ? r.t : r.s; for (const l of o.lines) B[l.sku] = (B[l.sku] || 0) + l.q; }   /* 12/12 · đơn Tele gửi qua acc sales → cột Tele */
  for (const t of S.ST.tele || []) { if (t.day !== day) continue; const r = get(t.out, outName(t.out), t.who); r.tele = t; for (const [k, q] of Object.entries(t.lines)) r.t[k] = (r.t[k] || 0) + q; }
  for (const r of M.values()) { r.tot = {}; for (const k of new Set([...Object.keys(r.s), ...Object.keys(r.t)])) r.tot[k] = (r.s[k] || 0) + (r.t[k] || 0); r.dup = Object.keys(r.t).filter(k => r.s[k] && r.t[k]); }
  return [...M.values()];
}
export function viewDaily(main) {
  const F = S.UI.dl = Object.assign({ d: today(), q: '', w: '' }, S.UI.dl || {});
  const q = F.q.trim().toLowerCase();
  const all = rows(F.d), L = all.filter(r => (!F.w || r.who === F.w) && (!q || r.name.toLowerCase().includes(q) || (r.out || '').includes(q))).sort((a, b) => b.dup.length - a.dup.length || a.name.localeCompare(b.name));
  const T = { s: 0, t: 0 }; L.forEach(r => { T.s += sum(r.s); T.t += sum(r.t); });
  const days = []; const w = S.ST.week; if (w) for (let d = new Date(w.from + 'T00:00:00Z'); d <= new Date(w.to + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 1)) days.push(d.toISOString().slice(0, 10));
  if (!days.includes(F.d)) days.push(F.d);
  main.innerHTML = `<div class="tools dl-f">
     <select id="dlD">${days.map(d => `<option value="${d}" ${d === F.d ? 'selected' : ''}>${d === today() ? 'Hôm nay · ' : ''}${dshort(d)}</option>`).join('')}</select>
     <input type="search" id="dlQ" placeholder="Tìm khách hàng" value="${esc(F.q)}">
     <select id="dlW"><option value="">Sales: tất cả</option>${SRS().map(p => `<option value="${esc(p.k)}" ${F.w === p.k ? 'selected' : ''}>${esc(p.n)}</option>`).join('')}</select>
     <button class="btn p s" data-a="dlAdd">＋ Nhập Tele cho khách</button></div>
   <div class="dl-sum"><span>Khách: <b>${L.length}</b></span><span>Sales: <b>${fmt(T.s)}</b> thùng</span><span>Tele: <b>${fmt(T.t)}</b> thùng</span><span>Tổng: <b>${fmt(T.s + T.t)}</b> thùng</span>${L.some(r => r.dup.length) ? `<span class="red-t"><b>⚠ ${L.filter(r => r.dup.length).length} khách có cả Sales và Tele cùng SKU</b></span>` : ''}</div>
   ${L.length ? `<div class="tbw"><table class="tb dl"><thead><tr><th>Khách hàng</th><th>Sales</th><th>Đơn (tổng)</th><th>Nguồn</th><th class="n">Tổng thùng</th></tr></thead><tbody>
   ${L.map(r => `<tr data-a="dlOpen" data-k="${esc(r.key)}" class="${r.dup.length ? 'dup' : ''}"><td><b>${esc(r.name)}</b>${r.out ? `<div class="mu sm">${esc(r.out)}</div>` : ''}</td><td>${esc(pn(r.who))}</td>
     <td>${Object.entries(r.tot).map(([k, v]) => `<span class="dl-k ${r.dup.includes(k) ? 'd' : ''}">${k} <b>${fmt(v)}</b></span>`).join('')}</td>
     <td class="sm">${sum(r.s) ? `<div><span class="src s">Sales</span> ${txt(r.s)}</div>` : ''}${sum(r.t) ? `<div><span class="src t">Tele</span> ${txt(r.t)}</div>` : ''}${r.dup.length ? `<div class="red-t"><b>⚠ Trùng ${r.dup.join(', ')}</b></div>` : ''}</td>
     <td class="n"><b>${fmt(sum(r.tot))}</b></td></tr>`).join('')}</tbody></table></div>` : '<p class="mu pad">Chưa có đơn Sales hay Tele nào trong ngày này.</p>'}`;
  $('#dlD').addEventListener('change', e => { F.d = e.target.value; viewDaily(main); });
  $('#dlW').addEventListener('change', e => { F.w = e.target.value; viewDaily(main); });
  $('#dlQ').addEventListener('input', e => { F.q = e.target.value; clearTimeout(viewDaily.t); viewDaily.t = setTimeout(() => { viewDaily(main); const i = $('#dlQ'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 250); });
}
/* thẻ chốt đơn của 1 khách: SKU × (Sales | Tele | Tổng), NPP sửa số Tele → lưu là trừ số chia sales + kho */
function card(key) {
  const F = S.UI.dl, r = rows(F.d).find(x => x.key === key) || (S.outById[key] ? { key, out: key, name: outName(key), who: S.outById[key][3], s: {}, t: {}, ords: [], tot: {}, dup: [] } : null); if (!r) return;
  const can = !!r.out;
  sheet(`Chốt đơn · ${esc(r.name)}<small>${esc(pn(r.who))} · ${dshort(F.d)}${r.out ? ' · ' + esc(r.out) : ''}</small>`, `
    <table class="tb dlc"><thead><tr><th>SKU</th><th class="n">Sales</th><th class="n">Tele</th><th class="n">Tổng</th></tr></thead><tbody>
    ${S.ST.skus.map(s => { const a = r.s[s.k] || 0, t = r.t[s.k] || 0; return `<tr class="${a && t ? 'dup' : ''}"><td><b>${s.k}</b></td><td class="n">${a ? fmt(a) : '<span class="mu">·</span>'}</td>
      <td class="n">${can ? `<input class="qin" type="number" inputmode="numeric" min="0" data-k="${s.k}" value="${t || ''}" placeholder="0">` : (t ? fmt(t) : '·')}</td><td class="n"><b data-tot="${s.k}" data-s="${a}">${a + t ? fmt(a + t) : '·'}</b></td></tr>`; }).join('')}
    <tr class="tot"><td>Tổng</td><td class="n">${fmt(sum(r.s))}</td><td class="n" id="dlTt">${fmt(sum(r.t))}</td><td class="n"><b id="dlTo">${fmt(sum(r.s) + sum(r.t))}</b></td></tr></tbody></table>
    ${r.ords.length ? `<h3>Đơn Sales trong ngày</h3>${r.ords.map(o => `<div class="dl-o" data-a="open" data-id="${o.id}"><b>${o.id}</b> · ${o.at.slice(11, 16)} · ${txt(Object.fromEntries(o.lines.map(l => [l.sku, l.q])))} <span class="tag ${o.st === 'ok' ? 'green' : 'amber'}">${o.st === 'ok' ? 'Đã duyệt' : 'Chờ duyệt'}</span></div>`).join('')}` : ''}
    ${r.tele ? `<p class="mu sm">Tele nhập lúc ${r.tele.at.slice(11, 16)} ${dshort(r.tele.at)}</p>` : ''}
    <p class="mu sm">Số Tele vẫn trừ số chia của <b>${esc(pn(r.who))}</b> và trừ kho NPP. Ô vàng = SKU có cả Sales và Tele, kiểm tra trùng.</p>`,
    can ? `<button class="btn p" data-a="dlSave" data-out="${esc(r.out)}">Lưu số Tele</button>` : '');
  const re = () => { let tt = 0, to = 0; document.querySelectorAll('#sh .qin').forEach(i => { const v = Math.max(0, Math.floor(+i.value || 0)), b = $(`#sh [data-tot="${i.dataset.k}"]`), a = +b.dataset.s; tt += v; to += a + v; b.textContent = a + v ? fmt(a + v) : '·'; i.closest('tr').classList.toggle('dup', !!(a && v)); });
    $('#dlTt').textContent = fmt(tt); $('#dlTo').textContent = fmt(to); };
  document.querySelectorAll('#sh .qin').forEach(i => i.addEventListener('input', re));
}
on('dlOpen', el => card(el.dataset.k));
on('dlSave', async el => {
  const lines = {}; document.querySelectorAll('#sh .qin').forEach(i => { const v = Math.floor(+i.value || 0); if (v > 0) lines[i.dataset.k] = v; });
  const r = await act('tele', { out: el.dataset.out, day: S.UI.dl.d, lines }, x => x && x.msg ? x.msg : 'Đã lưu số Tele · đã trừ số chia sales');
  if (r) closeSheet();
});
/* thêm khách chưa có đơn trong ngày: tìm outlet NPP TG3 */
on('dlAdd', () => {
  sheet('Nhập Tele cho khách', `<label class="lb">Tìm khách (tên hoặc mã)<input type="search" id="dlS" placeholder="Gõ tên khách…" autocomplete="off"></label><div id="dlSL" class="olist"></div>`);
  const i = $('#dlS'); i.focus();
  const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  i.addEventListener('input', () => { const q = norm(i.value.trim()); const L = q.length < 2 ? [] : S.OUTS.filter(o => !o[4] && (norm(o[1]).includes(q) || o[0].includes(q))).slice(0, 30);
    $('#dlSL').innerHTML = L.map(o => `<button data-a="dlPick" data-k="${esc(o[0])}"><b>${esc(o[1])}</b> <small>${esc(o[0])} · ${esc(o[2] || '')} · ${esc(pn(o[3]))}</small></button>`).join('') || (q.length >= 2 ? '<p class="mu">Không thấy khách</p>' : ''); });
});
on('dlPick', el => card(el.dataset.k));
