/* TG3 · bộ hiểu đơn gõ tắt: "/lên đơn Hữu Nghĩa 20th tiger bạc 250ml 10 ken lùn".
   Dùng chung trình duyệt + node (thử). Thêm cách ghi tắt: sửa ALIAS / CODE bên dưới. */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.SMART = f(); })(this, function () {
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')
    .replace(/(\d)([a-z])/g, '$1 $2').replace(/([a-z])(\d)/g, '$1$2').replace(/[^a-z0-9.\n]+/g, ' ').replace(/[ ]+/g, ' ').trim();

  /* mã SKU gõ thẳng */
  const CODE = { hs25: 'HS25', hs2: 'HS25', hs: 'HS25', hsc: 'HSC', lmc: 'LMC', ts25: 'TS25', ts2: 'TS25', tss: 'TSS', tc25: 'TC25', tc2: 'TC25', tcs: 'TCS', bix: 'BIX', bvc: 'BVC', l35: 'L35', lb3: 'L35', lb355: 'L35', lsc: 'LSC' };
  /* từ → nghĩa. b = nhãn, c = màu, s = cỡ (25 | 33 | chai) */
  const ALIAS = {
    heineken: { b: 'ken' }, ken: { b: 'ken' }, hnk: { b: 'ken' }, heniken: { b: 'ken' }, keng: { b: 'ken' },
    tiger: { b: 'tiger' }, ti: { b: 'tiger' }, go: { b: 'tiger' }, tigo: { b: 'tiger' }, tai: { b: 'tiger' }, tg: { b: 'tiger' },
    bivina: { b: 'bix' }, biavina: { b: 'bix' }, bivi: { b: 'bix' },
    larue: { b: 'larue' }, laru: { b: 'larue' }, lru: { b: 'larue' }, ru: { b: 'larue' },
    bac: { c: 'bac' }, silver: { c: 'bac' }, crystal: { c: 'bac' }, smooth: { c: 'bac' }, trang: { c: 'bac' },
    nau: { c: 'nau' }, xanh: { c: 'xanh' }, blue: { c: 'blue' }, special: { c: 'blue' },
    lun: { s: '25' }, nho: { s: '25' }, nhi: { s: '25' }, be: { s: '25' }, thap: { s: '25' }, '25': { s: '25' }, '25cl': { s: '25' }, '250': { s: '25' }, '250ml': { s: '25' },
    cao: { s: '33' }, '33': { s: '33' }, '33cl': { s: '33' }, '330': { s: '33' }, '330ml': { s: '33' }, sleek: { s: '33' },
    ket: { s: 'chai' }, chai: { s: 'chai' }, '355': { s: 'chai' }, '355ml': { s: 'chai' }
  };
  const STOP = new Set(['t', 'th', 'thung', 'k', 'ml', 'cl', 'lon', 'loai', 'bia', 'va', 'voi', 'them', 'nua', 'cho', 'ban', 'giao', 'don', 'len', 'cua', 'nhe', 'a', 'e']);
  const LABEL = { HS25: 'Ken bạc lùn', HSC: 'Ken bạc cao', LMC: 'Larue smooth lon', TS25: 'Tiger bạc lùn', TSS: 'Tiger bạc cao', TC25: 'Tiger nâu lùn', TCS: 'Tiger nâu cao', BIX: 'Bivina', BVC: 'Bia Việt', L35: 'Larue kết (chai 355)', LSC: 'Larue Special (blue)' };

  /* các từ của 1 dòng hàng → {sku, guess[], miss} ; ctx.b = nhãn của dòng trước (cho "10t bạc nhí") */
  function sku(words, ctx) {
    ctx = ctx || {};
    let b = null, c = null, s = null, lonBig = false; const guess = [];
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (CODE[w]) return { sku: CODE[w], guess: [] };
      if (w === 'la' && words[i + 1] === 'ru') { b = 'larue'; i++; continue; }
      if (w === 'bia' && words[i + 1] === 'viet') return { sku: 'BVC', guess: [] };
      if (w === 'lon') { lonBig = true; continue; }           // "lớn" và "lon" (lon bia) trùng sau khi bỏ dấu
      const a = ALIAS[w]; if (!a) continue;
      if (a.b) b = a.b; if (a.c) c = a.c; if (a.s) s = a.s;
    }
    if (!s && lonBig) s = '33';
    if (!b) { if (c === 'nau') b = 'tiger'; else if (ctx.b) { b = ctx.b; } else if (c === 'bac' && s === 'chai') b = 'larue'; }
    if (!b && s === 'chai') b = 'larue';
    if (!b) return { sku: null, miss: 'Chưa rõ nhãn (Ken, Tiger, Larue, Bivina…)' };
    if (b === 'bix') return { sku: 'BIX', guess, b };
    if (b === 'larue') {
      if (c === 'blue') return { sku: 'LSC', guess, b };   /* 09/12 · Larue Special (blue) có số chia từ W50 */
      if (s === 'chai') return { sku: 'L35', guess, b };
      if (!s && !c) guess.push('lon smooth');
      return { sku: 'LMC', guess, b };
    }
    if (b === 'ken') {
      if (c === 'xanh') return { sku: null, miss: 'Ken xanh không có trong danh sách NPP TG3', b };
      if (s === 'chai') return { sku: null, miss: 'Ken chai không có trong danh sách NPP TG3', b };
      if (!s) guess.push('lùn');
      return { sku: s === '33' ? 'HSC' : 'HS25', guess, b };
    }
    if (b === 'tiger') {
      if (s === 'chai') return { sku: null, miss: 'Tiger chai không có trong danh sách NPP TG3', b };
      if (!c) guess.push('nâu'); if (!s) guess.push('lùn');
      const bac = c === 'bac';
      return { sku: bac ? (s === '33' ? 'TSS' : 'TS25') : (s === '33' ? 'TCS' : 'TC25'), guess, b };
    }
    return { sku: null, miss: 'Chưa rõ SKU' };
  }

  /* số lượng: số trơn, có thể dính t/th/thùng; KHÔNG tính 250ml, 25cl, 355 sau nhãn… */
  function isQty(words, i) {
    const w = words[i]; if (!/^\d{1,5}$/.test(w)) return false;
    const nx = words[i + 1] || '', pv = words[i - 1] || '';
    if (['t', 'th', 'thung'].includes(nx)) return +w > 0;
    if (['ml', 'cl', 'k', 'ngan', 'nghin', 'd', 'dong', 'tr', 'trieu', '%'].includes(nx)) return false;
    if (['25', '33', '250', '330', '355'].includes(w) && (ALIAS[pv] || (CODE[pv] && !/\d/.test(pv)) || pv === 'ru' || pv === 'lon') && !(CODE[nx] || ALIAS[nx])) return false;
    return +w > 0;
  }

  /* 1 đoạn "tên outlet + các dòng hàng" */
  const FILL = ['ban', 'cho', 'giao', 'tiec', 'don', 'len', 'bo', 'sung', 'them', 'gui', 'lay', 'dat', 'khach', 'hang', 'a', 'e', 'nhe'];
  const isSkuW = w => !!(CODE[w] || ALIAS[w]) || w === 'la' || w === 'ru';
  function one(text, ctx) {
    let ph = ''; text = String(text).replace(/(?<!\d)(?:\+?84|0)\d(?:[ .]?\d){8}(?!\d)/, m => { ph = m.replace(/\D/g, ''); return ' '; });
    const words = norm(text).replace(/\n/g, ' ').split(' ').filter(Boolean);
    let k = 0; while (k < words.length && !isQty(words, k)) k++;
    let outWords = words.slice(0, k);
    let pre = []; while (outWords.length && isSkuW(outWords[outWords.length - 1]) && !(outWords.length === 1 && false)) pre.unshift(outWords.pop());
    if (pre.length && !pre.some(w => CODE[w] || (ALIAS[w] && ALIAS[w].b))) { outWords = outWords.concat(pre); pre = []; }   // "Út Nhỏ" không phải SKU
    while (outWords.length && FILL.includes(outWords[0])) outWords.shift();
    const lines = []; let i = k, lastB = ctx && ctx.b, extra = [];
    while (i < words.length) {
      const q = +words[i]; let j = i + 1; const seg = [];
      while (j < words.length && !isQty(words, j)) { seg.push(words[j]); j++; }
      const ws = seg.filter(w => !STOP.has(w) || w === 'lon');
      let r = sku(ws, { b: lastB });
      if (!r.sku && !lines.length && pre.length) { r = sku(pre.concat(ws), {}); }
      const rest = ws.filter(w => !isSkuW(w) && w !== 'lon');
      if (!lines.length && pre.length && rest.length) extra = rest;
      if (r.b) lastB = r.b;
      lines.push({ q, words: (lines.length ? '' : pre.join(' ') + ' ') + seg.join(' '), sku: r.sku, guess: r.guess || [], miss: r.miss || null });
      i = j;
    }
    let outlet = outWords.join(' ').trim();
    let name = '';                                                    // tên giữ dấu như người gõ
    if (outlet) { const ow = String(text).split(/\n/).join(' ').split(/\d/)[0].split(/[\s:*,;\-–]+/).filter(w => norm(w)); while (ow.length && FILL.includes(norm(ow[0]))) ow.shift(); while (ow.length && isSkuW(norm(ow[ow.length - 1])) && pre.length) ow.pop(); if (norm(ow.join(' ')) === outlet) name = ow.join(' '); }
    if (!outlet && extra.length) outlet = extra.join(' ');
    return { outlet, name: name || outlet, ph, lines, b: lastB };
  }

  /* cả tin: nhiều outlet (dòng "17. Diễm 30 lmc", hoặc dòng tên rồi các dòng hàng) */
  function parse(text) {
    const raw = String(text || '').replace(/^\s*\/\s*(l[eê]n\s*đ[oơ]n|len\s*don|ld|don)\b/i, '').trim();
    const L = raw.split(/\n+/).map(s => s.trim()).filter(Boolean);
    const groups = []; let cur = null;
    for (let line of L) {
      const n = norm(line), ws = n.split(' ');
      let numbered = /^\d+\s*[.)]/.test(line);
      if (!numbered && /^\d+\s+\S/.test(line) && ws[1] && !isSkuW(ws[1]) && !STOP.has(ws[1]) && ws.slice(2).some((w, i) => isQty(ws, i + 2))) { numbered = true; line = line.replace(/^\d+\s+/, '1. '); }
      const hasQty = ws.some((w, i) => isQty(ws, i));
      const startsQty = isQty(ws, 0);
      if (!cur || numbered || (!startsQty)) { cur = { text: line }; groups.push(cur); }
      else cur.text += '\n' + line;
      if (!hasQty && !numbered) cur.header = true;
    }
    const out = []; let ctx = {};
    for (const g of groups) { const raw = g.text.replace(/^\d+\s*[.)]\s*/, ''); const r = one(raw, ctx); r.raw = raw; ctx = { b: r.b }; if (r.outlet || r.lines.length) out.push(r); }
    return out;
  }

  /* gợi ý outlet: OUTS = [[code, name, ward, sr]] ; who = SR đang lên (ưu tiên tuyến mình) */
  function outlets(q, OUTS, who, n) {
    const t = norm(q).split(' ').filter(Boolean); if (!t.length) return [];
    const res = [];
    for (const o of OUTS) {
      const name = norm(o[1]), code = String(o[0]);
      let sc = 0;
      if (code === t.join('')) sc = 100;
      else if (name === t.join(' ')) sc = 90;
      else if ((' ' + name + ' ').includes(' ' + t.join(' ') + ' ')) sc = 80 + (name.startsWith(t.join(' ')) ? 5 : 0);   /* 09/12 · cả cụm khớp liền (vd 'huu nghia') */
      else if (t.every(w => (' ' + name + ' ').includes(' ' + w))) sc = 60 + (name.startsWith(t[0]) ? 10 : 0);
      else if (t.every(w => name.includes(w))) sc = 40;
      else { const hit = t.filter(w => name.includes(w)).length; if (hit && hit >= t.length - 1 && t.length > 1) sc = 20 + hit; }
      if (!sc) continue;
      if (who && o[3] === who) sc += 15;
      sc -= Math.min(10, Math.abs(name.length - t.join(' ').length) / 3);
      res.push([sc, o]);
    }
    return res.sort((a, b) => b[0] - a[0]).slice(0, n || 6).map(x => x[1]);
  }

  /* gợi ý SKU theo chữ đang gõ (từ cuối có thể gõ dở) */
  const ATTR = { HS25: ['ken', 'bac', '25'], HSC: ['ken', 'bac', '33'], LMC: ['larue', 'bac', '33'], L35: ['larue', 'bac', 'chai'], TS25: ['tiger', 'bac', '25'], TSS: ['tiger', 'bac', '33'], TC25: ['tiger', 'nau', '25'], TCS: ['tiger', 'nau', '33'], BIX: ['bix', '', '33'], BVC: ['bvc', '', '33'], LSC: ['larue', 'blue', '33'] };
  function skus(q) {
    const ws = norm(q).split(' ').filter(Boolean); const all = Object.keys(ATTR); if (!ws.length) return all;
    const last = ws[ws.length - 1];
    if (CODE[last]) return [CODE[last]];
    const fit = (k, w) => { const [b, c, sz] = ATTR[k]; return (!w.b || w.b === b) && (!w.c || w.c === c || (w.c === 'nau' && b === 'tiger' && c === 'nau')) && (!w.s || w.s === sz); };
    const want = {};
    const done = ALIAS[last] || last === 'lon' ? ws : ws.slice(0, -1);
    for (const w of done) { if (w === 'lon') { want.s = want.s || '33'; continue; } const a = ALIAS[w]; if (a) Object.assign(want, a); }
    if (want.c === 'nau') want.b = 'tiger';
    let L = all.filter(k => fit(k, want));
    if (done.length < ws.length) {                                   // từ cuối gõ dở
      const opts = Object.entries(ALIAS).filter(([a]) => a.startsWith(last)).map(([, v]) => v); if ('lon'.startsWith(last)) opts.push({ s: '33' });
      const codes = all.filter(k => k.toLowerCase().startsWith(last));
      L = L.filter(k => codes.includes(k) || opts.some(v => fit(k, Object.assign({}, want, v))));
    }
    const ex = sku(ws.filter(w => !STOP.has(w) || w === 'lon'), {});
    if (done.length === ws.length && ex.sku && L.includes(ex.sku)) L = [ex.sku].concat(L.filter(k => k !== ex.sku));
    return L.slice(0, 6);
  }
  return { norm, parse, one, sku, outlets, skus, isQty, LABEL, ALIAS, CODE };
});
