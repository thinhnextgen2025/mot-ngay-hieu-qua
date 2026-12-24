/* TG3 Connect · phần tính toán dùng chung cho máy chủ và trình duyệt.
   Trạng thái st: {week, people[], skus[], free[], base{who:{sku:q}}, orders[], adj[], stock[], msgs[], issues[], seen{}, seenTh{}, low{}, seq, mseq, iseq}
   Máy chủ là nơi quyết định; trình duyệt chỉ dùng để hiển thị và kiểm trước khi gửi. */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.TG3 = f(); })(this, function () {
  /* 10/12 · anh Thịnh: bỏ nhóm "Cả nhóm"; 2 nhóm theo team. Sales chỉ thấy tin của mình với NPP; NPP/SS thấy cả nhóm.
     'all' chỉ còn dùng nội bộ cho tin hệ thống (hàng về, kho thấp, chuyển số chia) → hiện trong mọi nhóm. */
  const CONVS = [{ id: 'tt', n: 'TG3 - Team Thịnh', d: 'NPP và Team Thịnh' }, { id: 'td', n: 'TG3 - Team a Điệp', d: 'NPP và Team a Điệp' }];
  const KINDS = ['Giao hàng', 'Số chia', 'Tồn kho', 'Vỏ két · POSM', 'Công nợ', 'Khác'];
  const IST = { open: 'Mới', doing: 'Đang xử lý', done: 'Đã xong' };
  const fmt = n => (Math.round(n) || 0).toLocaleString('vi-VN');
  const PK = st => { if (!st._pk) Object.defineProperty(st, '_pk', { value: Object.fromEntries(st.people.map(p => [p.k, p])), enumerable: false, writable: true }); return st._pk; };
  const pn = (st, k) => PK(st)[k]?.n || k;
  const convOf = (st, who) => { const g = PK(st)[who]?.g; return g === 'Team Thịnh' ? 'tt' : g === 'Team Điệp' ? 'td' : 'all'; };
  /* tin m có nằm trong nhóm cv không ('all' = tin hệ thống/đơn chung, hiện ở mọi nhóm) */
  const inCv = (m, cv) => m.cv === cv || (m.cv === 'all' && (m.t === 'sys' || m.t === 'ord' || !!m.oid || /^o:/.test(m.th || '')));
  /* người xem v = {role, who} có được thấy tin m không. Đơn của SR khác lọc riêng theo đơn (ownMsg). */
  function seeMsg(st, v, m) {
    if (v.role !== 'sr') return inCv(m, 'tt') || inCv(m, 'td');
    const me = 'sr:' + v.who;
    if (m.cv === 'all') return m.t === 'sys' && !m.oid && !m.th && (!m.to || m.to === me);
    if (m.cv !== convOf(st, v.who)) return false;
    if (m.by && String(m.by).startsWith('sr:') && m.by !== me) return false;   // tin của sales khác
    if (m.to && m.to !== me) return false;                                      // NPP/SS nhắn riêng sales khác
    return true;
  }
  function seeIss(st, v, i) {
    if (v.role !== 'sr') return true; const me = 'sr:' + v.who; if (i.cv !== convOf(st, v.who)) return false;
    if (i.by === me || i.owner === me || i.to === me) return true;
    return !String(i.by || '').startsWith('sr:') && !String(i.owner || '').startsWith('sr:') && !i.to;
  }
  const isFree = (st, s) => (st.free || []).includes(s);
  function idName(st, id) { if (id === 'npp') return 'NPP TG3'; if (id === 'sys') return 'Hệ thống'; if (id && id.startsWith('ss:')) return (st.users && st.users[id]) || ('SS ' + id.slice(3)); if (id && id.startsWith('sr:')) return pn(st, id.slice(3)); return id; }

  /* 09/12 · đơn còn chờ NPP quyết: chờ duyệt (GIỮ số) hoặc đỏ chưa gửi lại (KHÔNG giữ, chỉ hiện riêng "đỏ" để ae canh; NPP vẫn duyệt/từ chối được) */
  const held = o => o.st === 'pend' || (o.st === 'blk' && !o.re);
  const isRed = o => o.st === 'blk' && !o.re;
  function agg(st) {
    const chia = {}, xuat = {}, tra = {}, giu = {}, red = {}, kho = {};
    for (const p of st.people) { chia[p.k] = {}; xuat[p.k] = {}; tra[p.k] = {}; giu[p.k] = {}; red[p.k] = {}; const b = (st.base || {})[p.k] || {}; for (const s of st.skus) { chia[p.k][s.k] = b[s.k] || 0; xuat[p.k][s.k] = 0; tra[p.k][s.k] = 0; giu[p.k][s.k] = 0; red[p.k][s.k] = 0; } }
    for (const a of st.adj) { if (a.from && chia[a.from] && a.sku in chia[a.from]) chia[a.from][a.sku] -= a.q; if (a.to && chia[a.to] && a.sku in chia[a.to]) chia[a.to][a.sku] += a.q; }
    for (const s of st.skus) kho[s.k] = { open: 0, in: 0, kk: 0, out: 0, ret: 0, giu: 0, red: 0, set: false };
    for (const e of st.stock || []) for (const [k, q] of Object.entries(e.lines)) { const K = kho[k]; if (!K) continue; K.set = true; if (e.t === 'open') K.open += q; else if (e.t === 'in') K.in += q; else K.kk += q; }
    for (const o of st.orders) { for (const l of o.lines) { if (!kho[l.sku]) continue; const has = !!xuat[o.who];
      if (o.st === 'ok') { if (has) { xuat[o.who][l.sku] += l.q; tra[o.who][l.sku] += l.r || 0; } kho[l.sku].out += l.q; kho[l.sku].ret += l.r || 0; }
      else if (o.st === 'pend') { if (has) giu[o.who][l.sku] += l.q; kho[l.sku].giu += l.q; }
      else if (isRed(o)) { if (has) red[o.who][l.sku] += l.q; kho[l.sku].red += l.q; } } }
    /* 10/12 · đơn Tele (NPP nhập theo khách × ngày): vẫn trừ số chia của sales phụ trách outlet + trừ kho */
    for (const t of st.tele || []) for (const [k, q] of Object.entries(t.lines || {})) { if (!kho[k]) continue; if (xuat[t.who] && k in xuat[t.who]) xuat[t.who][k] += q; kho[k].out += q; }
    /* 12/12 · anh Thịnh: số hệ thống đưa lên là cập nhật cả Tồn kho: trừ phần NPP TG3 bán NGOÀI APP theo hệ thống, tính từ ngày tồn đầu (bán trước đó đã nằm trong tồn đầu).
       Mỗi sales × SKU: DMS từ ngày tồn đầu đến ngày DMS cuối − đơn đã duyệt trong app cùng khoảng (trừ phần trả); âm thì bỏ. */
    const KD = khoDms(st); for (const k in KD) if (kho[k] && kho[k].set) kho[k].dms = KD[k];   /* SKU chưa nhập tồn đầu: chưa trừ */
    for (const s of st.skus) { const K = kho[s.k]; K.dms = K.dms || 0; K.ton = K.open + K.in + K.kk - K.out + K.ret - K.dms; K.con = K.ton - K.giu; }
    if (st.khoFix) for (const k in st.khoFix) kho[k] = st.khoFix[k];   // SR: máy chủ gửi sẵn số kho tổng
    const con = (w, s) => (chia[w]?.[s] || 0) - (xuat[w]?.[s] || 0) + (tra[w]?.[s] || 0) - (giu[w]?.[s] || 0);
    return { chia, xuat, tra, giu, red, kho, con };
  }
  function khoDms(st) { const D = st.dms || (typeof globalThis !== 'undefined' && typeof globalThis.__TG3DMS === 'function' ? globalThis.__TG3DMS() : null), R = {};   /* máy chủ: DB không chứa dms → lấy qua __TG3DMS */ if (!D || !D.days) return R;
    const op = (st.stock || []).filter(e => e.t === 'open').map(e => String(e.at || '').slice(0, 10)).sort().pop(); if (!op) return R;
    for (const [w, days] of Object.entries(D.days)) { const ds = Object.keys(days).sort(), last = ds[ds.length - 1]; if (!last || last < op) continue;
      const dm = {}, ap = {};
      for (const d of ds) if (d >= op) for (const [k, q] of Object.entries(days[d])) dm[k] = (dm[k] || 0) + q;
      for (const o of st.orders) { const d = String(o.at2 || o.at).slice(0, 10); if (o.st !== 'ok' || o.who !== w || d < op || d > last) continue;
        for (const l of o.lines) ap[l.sku] = (ap[l.sku] || 0) + l.q - (l.r || 0); }
      for (const k in dm) { const g = Math.round(dm[k] - (ap[k] || 0)); if (g > 0) R[k] = (R[k] || 0) + g; } }
    return R; }
  function check(st, who, lines, skipId) {
    const A = agg(st); const res = []; const hold = {};
    if (skipId) { const o = st.orders.find(x => x.id === skipId); if (o && o.st === 'pend') for (const l of o.lines) hold[l.sku] = (hold[l.sku] || 0) + l.q; }
    for (const [sku, q0] of Object.entries(lines || {})) { const q = Math.floor(+q0); if (!(q > 0) || !A.kho[sku]) continue;
      const free = isFree(st, sku); const cc = A.con(who, sku) + (hold[sku] || 0); const kc = A.kho[sku].con + (hold[sku] || 0); const why = [];
      const kset = A.kho[sku].set !== false; if (!free && q > cc) why.push('chia'); if (kset && q > kc) why.push('kho');
      res.push({ sku, q, cc, kc: kset ? kc : null, free, why, max: Math.max(0, Math.min(free ? Infinity : cc, kset ? kc : Infinity)) }); }
    return { lines: res, ok: res.length > 0 && res.every(r => !r.why.length) };
  }
  function post(st, cv, by, t, x, at) { const m = Object.assign({ n: st.mseq++, cv, at, by, t }, x || {}); st.msgs.push(m); return m; }
  /* 10/12 · trả lời trong luồng của 1 sales → chỉ sales đó (và NPP/SS) thấy */
  function thTo(st, th) { const [k, id] = String(th || '').split(':'); const sr = x => String(x || '').startsWith('sr:') ? x : '';
    if (k === 'm') { const r = st.msgs.find(x => x.n === +id); return r ? (r.to || sr(r.by)) : ''; }
    if (k === 'i') { const v = st.issues.find(x => x.id === id); return v ? (v.to || sr(v.by) || sr(v.owner)) : ''; } return ''; }
  function reply(st, th, cv, by, txt, at) { const to = thTo(st, th); return post(st, cv, by, by === 'sys' ? 'sys' : 'txt', Object.assign({ txt, th }, to ? { to } : {}), at); }
  function place(st, who, out, lines, at, by, note, extra) {
    const c = check(st, who, lines, extra && extra.skip); if (!c.lines.length) return { err: 'Đơn chưa có SKU nào' };
    const id = 'DH-' + at.slice(5, 10).replace('-', '') + '-' + String(st.seq++).padStart(3, '0');
    const o = { id, at, who, out: out || null, by, lines: c.lines.map(l => ({ sku: l.sku, q: l.q, q0: l.q, r: 0, cc: l.cc, kc: l.kc, why: l.why })), st: c.ok ? 'pend' : 'blk', src: 'app', log: [[at, 'Gửi đơn · ' + idName(st, by)]] };
    if (extra) for (const k of ['on', 'ph', 'via', 'ch']) if (extra[k]) o[k] = extra[k];   /* 12/12 · ch='tele' = đơn telesales (acc sales dùng chung) */
    o.log.push([at, c.ok ? 'Đủ số chia và tồn kho · chờ NPP duyệt, đang giữ số' : 'Không đủ số chia hoặc tồn kho · chặn, đã báo trong nhóm']);
    st.orders.push(o); post(st, convOf(st, who), by, 'ord', { oid: id }, at);
    if (note) reply(st, 'o:' + id, convOf(st, who), by, note, at);
    return { order: o };
  }
  function reject(st, id, by, why, at) { const o = st.orders.find(x => x.id === id); if (!o || !held(o)) return { err: 'Đơn không còn chờ duyệt' };
    o.st = 'rej'; o.why = why; o.log.push([at, 'NPP từ chối · ' + why]); post(st, convOf(st, o.who), 'sys', 'sys', { txt: `${idName(st, by)} từ chối đơn ${id}: ${why}`, oid: id }, at); return {}; }
  function approve(st, id, newQ, by, at, why, force) {
    const o = st.orders.find(x => x.id === id); if (!o || (o.st !== 'pend' && o.st !== 'blk')) return { err: 'Đơn không còn ở trạng thái chờ duyệt' };
    if (o.re) return { err: 'Đơn này đã gửi lại thành ' + o.re }; const wasBlk = o.st === 'blk';
    if (newQ && o.lines.some(l => newQ[l.sku] == null)) return { err: 'Đơn vừa đổi SKU, mở lại đơn rồi duyệt' };
    const want = Object.fromEntries(o.lines.map(l => [l.sku, newQ && newQ[l.sku] != null ? Math.floor(+newQ[l.sku]) : l.q]));
    for (const l of o.lines) if (!(want[l.sku] >= 0) || want[l.sku] > l.q) return { err: `${l.sku}: chỉ duyệt từ 0 đến ${fmt(l.q)} thùng` };
    if (Object.values(want).every(v => !v)) return reject(st, id, by, why || 'NPP giảm hết số', at);
    const ck = check(st, o.who, want, id); const bad = ck.lines.filter(l => l.why.length);
    /* 09/12 · anh Thịnh: vượt chia/kho vẫn duyệt được, cộng vào số âm (linh hoạt) · chỉ ghi lại để ae biết */
    const neg = bad.map(l => l.sku + ' ' + l.why.map(w => w === 'kho' ? 'kho còn ' + fmt(l.kc - l.q) : 'chia còn ' + fmt(l.cc - l.q)).join(', '));
    if (neg.length && !force) return { err: 'Duyệt sẽ làm âm: ' + neg.join(' · ') + '. Bấm duyệt lại và xác nhận nếu vẫn duyệt.', over: neg };
    const ch = []; for (const l of o.lines) if (want[l.sku] !== l.q) { ch.push(`${l.sku} ${l.q}→${want[l.sku]}`); l.q = want[l.sku]; }
    o.lines = o.lines.filter(l => l.q > 0); o.st = 'ok'; o.ab = by; o.at2 = at; if (neg.length) o.neg = neg; if (wasBlk) o.log.push([at, 'NPP duyệt đơn đang bị chặn']);
    if (neg.length) o.log.push([at, 'Duyệt vượt · ' + neg.join(', ')]);
    o.log.push([at, ch.length ? `${idName(st, by)} duyệt có sửa: ${ch.join(', ')}${why ? ' · ' + why : ''}` : `${idName(st, by)} duyệt · cộng vào số xuất`]);
    post(st, convOf(st, o.who), 'sys', 'sys', { txt: `${idName(st, by)} đã duyệt đơn ${id}${ch.length ? ' (sửa ' + ch.join(', ') + ')' : ''}${neg.length ? ' · vượt: ' + neg.join(', ') : ''}`, oid: id }, at);
    if (ch.length && why) reply(st, 'o:' + id, convOf(st, o.who), by, why, at);
    const A = agg(st); st.low = st.low || {};
    for (const l of o.lines) { const K = A.kho[l.sku]; const b = K.open + K.in; if (b > 0 && K.con < b * 0.1 && !st.low[l.sku]) { st.low[l.sku] = 1; post(st, 'all', 'sys', 'sys', { txt: `Kho ${l.sku} còn ${fmt(K.con)} thùng, dưới 10% tồn đầu tuần. Lên ${l.sku} vừa đủ.` }, at); } }
    return {};
  }
  function cancel(st, id, by, at) { const o = st.orders.find(x => x.id === id); if (!o || !held(o)) return { err: 'Đơn không còn chờ duyệt' };
    o.st = 'cancel'; o.log.push([at, 'Huỷ đơn · trả lại số đang giữ']); post(st, convOf(st, o.who), 'sys', 'sys', { txt: `${idName(st, by)} huỷ đơn ${id}`, oid: id }, at); return {}; }
  function giveBack(st, id, ret, why, by, at) { const o = st.orders.find(x => x.id === id); if (!o || o.st !== 'ok') return { err: 'Chỉ trả hàng cho đơn đã duyệt' };
    const parts = []; for (const [sku, v0] of Object.entries(ret || {})) { const v = Math.floor(+v0); const l = o.lines.find(x => x.sku === sku); if (!l || !(v >= 0) || v > l.q - (l.r || 0)) return { err: `${sku} chỉ trả được tối đa ${fmt(l ? l.q - (l.r || 0) : 0)} thùng` }; }
    for (const [sku, v0] of Object.entries(ret)) { const v = Math.floor(+v0); if (v > 0) { const l = o.lines.find(x => x.sku === sku); l.r = (l.r || 0) + v; parts.push(v + ' ' + sku); } }
    if (!parts.length) return { err: 'Chưa nhập số thùng trả' };
    (o.rets = o.rets || []).push({ at, why, by, k: /thiếu/i.test(why) ? 'short' : 'ret', l: Object.fromEntries(Object.entries(ret).map(([k, v]) => [k, Math.floor(+v)]).filter(x => x[1] > 0)) });
    o.log.push([at, 'Trả ' + parts.join(', ') + ' · ' + why + ' → cộng lại số chia và tồn kho']); reply(st, 'o:' + id, convOf(st, o.who), by, `Ghi trả ${parts.join(', ')} · ${why}`, at); return {}; }
  /* 09/12 · NPP bấm "Báo key" (đơn đã duyệt, sales được phép key lên hệ thống) → sales thấy nút Key */
  function kreq(st, id, by, at) { const o = st.orders.find(x => x.id === id); if (!o) return { err: 'Không thấy đơn' };
    if (o.st !== 'ok') return { err: 'Chỉ báo key đơn đã duyệt' }; if (o.kreq) return {};
    o.kreq = at; const txt = `${idName(st, by)} báo key đơn ${id} · sales key lên hệ thống rồi bấm Đã key`;
    o.log.push([at, txt]); reply(st, 'o:' + id, convOf(st, o.who), 'sys', txt, at);
    post(st, convOf(st, o.who), 'sys', 'sys', { txt: `🔑 ${idName(st, by)} báo key đơn ${id} cho ${(PK(st)[o.who] || {}).n || o.who}`, oid: id }, at); return {}; }
  /* Sales bấm Key: đã nhập đơn lên hệ thống bán hàng của công ty (chỉ sau khi NPP báo key). sku = '*' là cả đơn */
  function key(st, id, sku, v, by, at) { const o = st.orders.find(x => x.id === id); if (!o) return { err: 'Không thấy đơn' };
    if (o.st !== 'ok') return { err: 'Chỉ key đơn đã duyệt' }; if (!o.kreq && !o.keyed) return { err: 'NPP chưa báo key đơn này' };
    const L = sku === '*' ? o.lines : o.lines.filter(l => l.sku === sku); if (!L.length) return { err: 'Không thấy SKU' };
    const ch = L.filter(l => !!l.k !== !!v); if (!ch.length) return {};
    for (const l of ch) l.k = v ? at : null;
    const all = o.lines.every(l => l.k); const was = !!o.keyed; o.keyed = all ? at : null;
    const txt = `${idName(st, by)} ${v ? 'đã key' : 'bỏ key'} ${sku === '*' || ch.length === o.lines.length ? 'cả đơn' : ch.map(l => l.sku).join(', ')} lên hệ thống`;
    o.log.push([at, txt]); reply(st, 'o:' + id, convOf(st, o.who), 'sys', txt, at);
    if (all && !was) post(st, convOf(st, o.who), 'sys', 'sys', { txt: `✓ ${idName(st, by)} đã key đơn ${id} lên hệ thống`, oid: id }, at);
    return {}; }
  /* 09/12 · Sales sửa đơn đỏ (bị chặn / NPP trả ra) rồi gửi lại chính đơn đó. NPP đã gửi lại đơn này (o.re) thì khoá. */
  function srEdit(st, id, lines, by, at) { const o = st.orders.find(x => x.id === id); if (!o) return { err: 'Không thấy đơn' };
    if (o.st !== 'blk' && o.st !== 'rej' && o.st !== 'pend') return { err: 'Đơn đã được NPP xử lý, không sửa được' }; if (o.re) return { err: 'NPP đã gửi lại đơn này thành ' + o.re };
    const c = check(st, o.who, lines, o.id); if (!c.lines.length) return { err: 'Đơn chưa có SKU nào' };
    const old = o.lines.map(l => l.sku + ' ' + l.q).join(', '); const was = o.st;
    o.lines = c.lines.map(l => ({ sku: l.sku, q: l.q, q0: l.q, r: 0, cc: l.cc, kc: l.kc, why: l.why })); o.st = c.ok ? 'pend' : 'blk'; o.at3 = at; o.v = (o.v || 0) + 1; if (was === 'rej') { o.why0 = o.why; o.why = null; }
    const nw = o.lines.map(l => l.sku + ' ' + l.q).join(', ');
    const txt = `${idName(st, by)} sửa đơn: ${old} → ${nw} · ${c.ok ? 'gửi lại, chờ NPP duyệt' : 'vẫn vượt số chia/kho, còn chặn'}`;
    o.log.push([at, txt]); reply(st, 'o:' + id, convOf(st, o.who), by, txt, at); return { st: o.st }; }
  /* 09/12 · Sales xoá đơn rác: chỉ đơn đã bị NPP từ chối hoặc bị chặn (đơn đã trả về sales). Xoá mềm: st = 'del', không ảnh hưởng số chia/kho */
  function del(st, id, by, at) { const o = st.orders.find(x => x.id === id); if (!o) return { err: 'Không thấy đơn' };
    if (o.st !== 'rej' && o.st !== 'blk') return { err: 'Chỉ xoá được đơn bị từ chối hoặc bị chặn' };
    o.st0 = o.st; o.st = 'del'; o.del = at; o.log.push([at, idName(st, by) + ' xoá đơn']); return {}; }
  /* 09/12 · Note của NPP/SS trên đơn: lưu lại (ai, lúc nào), hiện cho mọi người xem đơn */
  function note(st, id, txt, by, at) { const o = st.orders.find(x => x.id === id); if (!o) return { err: 'Không thấy đơn' }; if (!txt) return { err: 'Chưa ghi gì' };
    (o.notes = o.notes || []).push({ at, by, txt }); o.log.push([at, 'Note · ' + idName(st, by) + ': ' + txt]); reply(st, 'o:' + id, convOf(st, o.who), by, '📝 ' + txt, at); return {}; }
  /* tình trạng cuối của đơn: Thành công / Hủy / trả / giao thiếu */
  function fin(o) { const ret = {}, short = {};
    for (const r of o.rets || []) for (const [k, q] of Object.entries(r.l || {})) { const T = (r.k ? r.k === 'short' : /thiếu/i.test(r.why)) ? short : ret; T[k] = (T[k] || 0) + q; }
    const known = Object.values(ret).concat(Object.values(short)).reduce((a, b) => a + b, 0);
    const all = (o.lines || []).reduce((a, l) => a + (l.r || 0), 0); if (all > known) ret['?'] = all - known;   // trả ghi trước khi có lịch sử
    const t = o.st === 'ok' ? 'Thành công' : o.st === 'del' ? 'Đã xoá' : o.st === 'cancel' || o.st === 'rej' ? 'Hủy' : o.st === 'blk' ? 'Bị chặn' : 'Chờ duyệt';
    return { t, ret, short }; }
  /* 09/12 · đối chiếu DMS ↔ app cho 1 người bán, theo SKU, tính đến ngày DMS có số (asOf).
     dms = DMS cả tuần đến asOf · pre = phần DMS đã trừ trước khi dùng app · app = đơn NPP duyệt trong app đến asOf (trừ phần trả)
     gap = (dms − pre) − app: > 0 bán ngoài app (DMS có, app không) · < 0 app duyệt nhưng DMS chưa có (chưa key / hệ thống chưa cập nhật)
     done = phần "bán ngoài app" SS đã trừ vào số chia (adj src dmsgap) */
  function dmsCmp(st, who) { const D = st.dms; if (!D || !D.sold || !D.sold[who]) return null; const asOf = (D.asOf || {})[who] || ''; const R = {};
    const row = k => R[k] = R[k] || { dms: 0, pre: 0, app: 0, done: 0, outs: {}, dc: {} };
    for (const [k, o] of Object.entries(D.sold[who])) { const r = row(k); for (const [c, q] of Object.entries(o)) { r.dms += q; r.outs[c] = (r.outs[c] || 0) + q; r.dc[c] = (r.dc[c] || 0) + q; } }
    for (const a of st.adj) { if (a.src === 'dms' && a.from === who) row(a.sku).pre += a.q; if (a.src === 'dmsgap') { if (a.from === who) row(a.sku).done += a.q; if (a.to === who) row(a.sku).done -= a.q; } }
    for (const o of st.orders) if (o.st === 'ok' && o.who === who && asOf && (o.at2 || o.at).slice(0, 10) <= asOf) for (const l of o.lines) { const r = row(l.sku);
      const late = (o.rets || []).filter(x => (x.at || '').slice(0, 10) > asOf).reduce((a, x) => a + ((x.l || {})[l.sku] || 0), 0);   /* trả sau ngày chốt DMS: chưa tính vào DMS */
      const net = l.q - Math.max(0, (l.r || 0) - late); r.app += net; if (o.out) r.outs[o.out] = (r.outs[o.out] || 0) - net; else r.noOut = (r.noOut || 0) + net; }
    for (const r of Object.values(R)) { r.dms = Math.round(r.dms); r.gap = Math.round(r.dms - r.pre - r.app);
      /* 24/12 · anh Thịnh: một bộ số = MNHQ (đã bán = DMS cộng ròng). Outlet có trả hàng trên hệ thống (DMS âm) được bù; outlet chỉ lệch do đơn app chưa key vẫn không bù */
      const pos = Object.entries(r.outs).reduce((a, [c, v]) => a + Math.max(v, Math.min(0, r.dc[c] || 0)), 0);
      r.out = Math.max(r.gap, Math.round(pos - r.pre - (r.noOut || 0))); r.need = r.out - r.done; }
    return { asOf, at: D.at, rows: R }; }
  function newIssue(st, x, at) { const v = Object.assign({ id: 'V' + st.iseq++, st: 'open', at }, x); if (!String(v.by).startsWith('sr:') && String(v.owner).startsWith('sr:')) v.to = v.owner;
    st.issues.push(v); post(st, x.cv, x.by, 'iss', Object.assign({ iid: v.id }, v.to ? { to: v.to } : {}), at); return v; }
  function setIssue(st, id, s, by, at) { const v = st.issues.find(x => x.id === id); if (!v) return { err: 'Không thấy vấn đề' }; v.st = s;
    reply(st, 'i:' + id, v.cv, 'sys', `${idName(st, by)} chuyển sang “${IST[s]}”`, at); if (s === 'done') post(st, v.cv, 'sys', 'sys', { txt: `✓ ${idName(st, by)} đã xử lý xong: ${v.title}`, iid: id }, at); return {}; }
  /* 12/12 · đơn bị chặn (chưa gửi lại): khi số chia / tồn kho được bơm thêm và giờ đã đủ → tự chuyển "Chờ NPP duyệt" (giữ số như đơn mới), cũ trước mới sau */
  function reblk(st, at) { const done = [];
    for (const o of st.orders.filter(o => o.st === 'blk' && !o.re && !o.other).sort((a, b) => a.at < b.at ? -1 : 1)) {
      const c = check(st, o.who, Object.fromEntries(o.lines.map(l => [l.sku, l.q])), o.id); if (!c.ok || c.lines.length !== o.lines.length) continue;
      for (const l of o.lines) { const k = c.lines.find(x => x.sku === l.sku); l.cc = k.cc; l.kc = k.kc; l.why = []; }
      o.st = 'pend'; o.v = (o.v || 0) + 1; o.log.push([at, 'Số chia / tồn kho đã được bổ sung, giờ đủ · tự chuyển chờ NPP duyệt, đang giữ số']);
      done.push(o.id); }   /* không đăng tin vào chat (anh Thịnh 12/12): chỉ ghi lịch sử đơn, thẻ tự đổi */
    return done; }
  return { khoDms, CONVS, reblk, inCv, seeMsg, seeIss, KINDS, IST, fmt, PK, pn, convOf, isFree, idName, held, isRed, agg, check, post, reply, place, reject, approve, cancel, giveBack, kreq, key, note, del, srEdit, fin, dmsCmp, newIssue, setIssue };
});
