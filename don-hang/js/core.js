/* Lõi dùng chung: dữ liệu, quyền, định dạng, gửi thao tác, khung nổi (sheet), thông báo. */
export const T = window.TG3, SM = window.SMART;
export const S = { NET: null, ME: null, ST: null, OUTS: [], outById: {}, UI: { tab: null, cv: null, open: null, drafts: {}, f: {} } };

/* ---------- định dạng ---------- */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const fmt = n => T.fmt(n);
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const today = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
export const dshort = d => { const [, m, dd] = d.slice(0, 10).split('-'); return `${+dd}/${+m}`; };
export const when = at => (at.slice(0, 10) === today() ? '' : dshort(at) + ' ') + at.slice(11, 16);
export const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- vai trò ---------- */
export const role = () => S.ME.role;
export const isSR = () => role() === 'sr', isNPP = () => role() === 'npp', isSS = () => role() === 'ss', isQL = () => role() === 'ql';
export const canOrder = () => isSR() || isNPP();          // ai được lên đơn
export const MEID = () => S.ME.id || (isSR() ? 'sr:' + S.ME.who : isNPP() ? 'npp' : 'ss:' + S.ME.u);

/* ---------- dữ liệu ---------- */
export const PK = () => T.PK(S.ST);
export const pn = k => T.pn(S.ST, k);
export const idName = id => T.idName(S.ST, id);
export const convOf = w => T.convOf(S.ST, w);
export const isFree = s => T.isFree(S.ST, s);
export const agg = () => T.agg(S.ST);
export const check = (who, lines, skip) => T.check(S.ST, who, lines, skip);
export const SRS = () => S.ST.people.filter(p => p.g.startsWith('Team'));
export const myConvs = () => isSR() ? T.CONVS.filter(c => c.id === convOf(S.ME.who)) : T.CONVS;   /* 10/12 · bỏ nhóm Cả nhóm */
export const outName = id => id ? (S.outById[id] ? S.outById[id][1] : id) : '';
export const outOf = o => o.out ? outName(o.out) : (o.on || (PK()[o.who] && !PK()[o.who].g.startsWith('Team') ? pn(o.who) : ''));
export const phOf = o => o.ph || (o.out && (S.ST.phones || {})[o.out]) || '';
export const qty = o => o.lines.reduce((a, l) => a + l.q, 0);
export const retQ = o => o.lines.reduce((a, l) => a + (l.r || 0), 0);
export const keyN = o => o.lines.filter(l => l.k).length;
export const MYG = () => isSS() ? ({ hvthinh: 'Team Thịnh', vcdiep: 'Team Điệp' })[S.ME.u] || null : null;   /* 12/12 · SS chỉ thấy team mình */
const grpOf = w => (S.ST.people.find(p => p.k === w) || {}).g || '';
export const ASW = () => isSR() ? S.ME.who : (isSS() && S.UI.as) || null;   /* 12/12 · anh Thịnh: SS xem như sales (chọn 1 sales) */
export const mineOrders = () => S.ST.orders.filter(o => !o.other && o.st !== 'del' && (!ASW() || o.who === ASW()) && (!MYG() || !grpOf(o.who).startsWith('Team') || grpOf(o.who) === MYG()));
export const ord = id => S.ST.orders.find(o => o.id === id);
/* nhóm trạng thái dùng chung cho bảng, lọc, thẻ */
export function stage(o) {
  if (o.st === 'pend') return 'pend';
  if (o.st === 'ok') return o.keyed ? 'keyed' : 'tokey';
  if (o.st === 'blk' || o.st === 'rej') return 'bad';
  return 'off';                                          // đã huỷ
}
export const STAGE = { pend: 'Chờ duyệt', tokey: 'Chờ key', keyed: 'Đã key', bad: 'Bị chặn · từ chối', off: 'Đã huỷ' };
export function stTag(o) {
  const m = { pend: ['Chờ NPP duyệt', 'amber'], ok: o.keyed ? ['Đã key', 'green'] : o.kreq ? ['Chờ sales key', 'blue'] : ['Đã duyệt · chờ báo key', 'green'], del: ['Đã xoá', 'grey'], blk: [o.re ? 'Đã gửi lại' : 'Vượt · chờ NPP', 'red'], rej: ['NPP từ chối', 'red'], cancel: ['Đã huỷ', 'grey'] }[o.st];
  return `<span class="tag ${m[1]}">${m[0]}</span>`;
}

/* 09/12 · thanh các bước của đơn: Gửi → NPP duyệt (trừ số chia + kho) → Key lên hệ thống → Trả hàng (nếu có) */
export function phases(o, mini) {
  const f = o.st === 'ok' ? (o.rets || []).length || o.lines.some(l => l.r) : false;
  const sum = (o.rets || []).reduce((a, r) => a + Object.values(r.l || {}).reduce((x, y) => x + y, 0), 0) || o.lines.reduce((a, l) => a + (l.r || 0), 0);
  const ap = o.st === 'pend' ? ['cur', 'Chờ duyệt', ''] : o.st === 'ok' ? ['done', 'Đã duyệt', o.at2 ? when(o.at2) : ''] : o.st === 'blk' ? ['bad', 'Bị chặn', 'vượt chia/kho'] : o.st === 'rej' ? ['bad', 'Từ chối', ''] : ['off', 'Đã huỷ', ''];
  const k = keyN(o), kq = o.st !== 'ok' ? ['todo', 'Báo key', ''] : o.kreq || o.keyed ? ['done', 'NPP báo key', o.kreq ? when(o.kreq) : ''] : ['cur', 'Chờ báo key', 'NPP'];
  const ky = o.st !== 'ok' || !(o.kreq || o.keyed) ? ['todo', 'Sales key', ''] : o.keyed ? ['done', 'Đã key', when(o.keyed)] : ['cur', 'Chờ sales key', k ? k + '/' + o.lines.length + ' SKU' : ''];
  const rt = o.st !== 'ok' ? null : f ? ['ret', 'Có trả', fmt(sum) + ' thùng'] : ['opt', 'Trả hàng', 'nếu có'];
  const L = [['done', 'Gửi', when(o.at)], ap, kq, ky, ...(rt ? [rt] : [])];
  const SH = { 'Chờ duyệt': 'Duyệt', 'Đã duyệt': 'Duyệt', 'Bị chặn': 'Chặn', 'Từ chối': 'Từ chối', 'Đã huỷ': 'Huỷ', 'Báo key': 'Báo key', 'NPP báo key': 'Báo key', 'Chờ báo key': 'Báo key', 'Sales key': 'Key', 'Đã key': 'Key', 'Chờ sales key': 'Key', 'Có trả': 'Trả', 'Trả hàng': 'Trả' };
  return `<ol class="ph${mini ? ' mini' : ''}">${L.map(([c, n, t]) => `<li class="${c}" title="${n}"><i></i><b>${mini || document.body.classList.contains('mob') ? SH[n] || n : n}</b>${t && !mini ? `<small>${esc(t)}</small>` : ''}</li>`).join('')}</ol>`;
}
export const lastNote = o => { const n = (o.notes || []).slice(-1)[0]; return n ? n : null; };

/* ---------- thông báo + gửi thao tác ---------- */
export function toast(t, kind) { const e = $('#toast'); e.textContent = t; e.className = 'toast on ' + (kind || ''); clearTimeout(toast.h); toast.h = setTimeout(() => e.className = 'toast', 3200); }
let busy = false;
export async function act(type, x = {}, okMsg) {
  if (busy) return null; busy = true;
  const wt = setTimeout(() => toast('Đang gửi…'), 400);
  try {
    const r = await S.NET.act(Object.assign({ type, rid: rid() }, x));
    try { await reload(); } catch (e) { console.warn(e); }
    if (okMsg) toast(typeof okMsg === 'function' ? okMsg(r) : okMsg, 'ok'); else if ($('#toast').textContent === 'Đang gửi…') $('#toast').className = 'toast';
    return r || {};
  } catch (e) { toast(e.message, 'bad'); return null; }
  finally { busy = false; clearTimeout(wt); }
}
export const isBusy = () => busy;
let renderFn = () => {};
export const onRender = f => renderFn = f;
export async function reload() { S.ST = await S.NET.state(); renderFn(); }
export const rerender = () => renderFn();

/* ---------- khung nổi bên phải (chi tiết) + hộp thoại ---------- */
export function sheet(title, body, foot) {
  $('#sh').innerHTML = `<header><h2>${title}</h2><button class="x" data-a="closeSheet" aria-label="Đóng">×</button></header><div class="sb">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}`;
  $('#sh').classList.add('on'); $('#veil').classList.add('on');
}
export function closeSheet() { $('#sh').classList.remove('on'); $('#veil').classList.remove('on'); S.UI.open = null; }
export const sheetOpen = () => $('#sh').classList.contains('on');

/* ---------- CSV (mở bằng Excel) ---------- */
export function csv(name, rows) {
  const s = '﻿' + rows.map(r => r.map(v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v)) v = "'" + v; return /[",\r\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], { type: 'text/csv;charset=utf-8' })); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

/* ---------- bộ phát sự kiện: data-a="ten" ---------- */
export const A = {};
export const on = (name, f) => { A[name] = f; };
